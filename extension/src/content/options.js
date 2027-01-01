// From a fact to what one field takes: the option to pick in a select, radio
// group or button group, or the words to type in a text box. Pure. When no
// option clearly says the applicant's answer, `choose` answers "none" (-1).
// `closest` then names the nearest option for the few facts in CLOSEST, for
// the applicant to check; every other field is left for them, never guessed.
(function (root, factory) {
  const text = typeof require === "function" ? require("./text.js") : root.__jfh.text;
  const profile = typeof require === "function" ? require("./profile.js") : root.__jfh.profile;
  const api = factory(text, profile);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { options: api });
})(globalThis, function (text, profile) {
  "use strict";

  const { words, isPlaceholder } = text;

  const DECLINE =
    /\b(decline|declined|prefer not|rather not|don t wish|do not wish|not wish to|choose not|not (to )?(say|answer|disclose|specify|self identify)|not (specified|disclosed|stated)|undisclosed|i don t want|do not want to answer)\b/;

  const YES = /^(yes|y|true)\b/;
  const NO = /^(no|n(?! a\b)|false)\b/;
  const SPONSOR = /^i (do |will |would )?(not |don t |won t )?(need|require)\b.*\bsponsor/;
  const NO_SPONSOR = /^i (do not|don t|will not|won t|would not) (need|require)\b.*\bsponsor/;

  const MAJOR_NAMES = { "computer science": ["Computer and Information Science", "Computer and Information Sciences"] };
  const WORKDAY_MAJORS = [...MAJOR_NAMES["computer science"], "Computer Science"];
  const CS_SAVED = ["computer science", "computer science bs", "b s computer science", "cs"];

  // Each option key of the Application answers, as forms word it. `not`
  // vetoes an option that also mentions the words of another answer.
  const CHOICES = {
    phone_type: {
      Mobile: { any: /\b(mobile|cell|cellular|cellphone)\b/, not: /\b(work|business)\b/ },
    },
    yesno: {
      yes: { any: YES },
      no: { any: NO },
    },
    gender: {
      male: { any: /^(male|man|cis ?male|cisgender (male|man))$|\bmale\b|\bman\b/, not: /female|woman|trans|non ?binary/ },
      female: { any: /^(female|woman|cis ?female|cisgender (female|woman))$|\bfemale\b|\bwoman\b/, not: /trans|non ?binary/ },
      non_binary: { any: /non ?binary|genderqueer|gender non ?conforming/ },
      declined: { any: DECLINE },
    },
    hispanic_latino: {
      yes: { any: /^yes\b|^hispanic or latin[oax]$|^hispanic\b/, not: /\bnot\b/ },
      no: { any: /^no\b|\bnot hispanic\b/ },
      declined: { any: DECLINE },
    },
    race: {
      american_indian_alaska_native: { any: /american indian|alaska/ },
      asian: { any: /\basian\b/, not: /\bwhite\b/ },
      black_african_american: { any: /\bblack\b|african american/ },
      native_hawaiian_pacific_islander: { any: /hawaiian|pacific islander/ },
      white: { any: /\bwhite\b|caucasian/ },
      two_or_more: { any: /two or more|multi ?racial|mixed/ },
      declined: { any: DECLINE },
    },
    veteran_status: {
      protected_veteran: {
        any: /identify as (one or more of the classifications of )?(a )?protected veteran|^i am a (protected )?veteran|^protected veteran\b|^yes\b/,
        not: /\bnot\b/,
      },
      not_protected_veteran: { any: /\bnot a protected veteran\b|\bam not a protected\b/ },
      not_veteran: { any: /\bnot a veteran\b|\bnever served\b|\bno military\b|\bam not a veteran\b|^no\b/ },
      declined: { any: DECLINE },
    },
    disability_status: {
      yes: { any: /^yes\b|\bi have a disability\b|\bhave (had )?one\b/, not: /\bdon t\b|\bdo not\b|\bnot\b/ },
      no: { any: /^no\b|\bi do not have a disability\b|\bdon t have a disability\b/ },
      declined: { any: DECLINE },
    },
    work_authorization_status: {
      us_citizen: { any: /\bu ?s citizen\b|\bcitizen of the (united states|u ?s)\b|^citizen$|\bus national\b/, not: /\bnot\b/ },
      permanent_resident: { any: /\bpermanent resident\b|\bgreen card\b|\blawful permanent\b/ },
      f1_student: { any: /\bf ?1\b|\bstudent visa\b|\bopt\b|\bcpt\b/ },
      h1b: { any: /\bh ?1 ?b\b/ },
      asylee_refugee: { any: /\basyl|\brefugee\b/ },
      other_visa: { any: /^other\b|\bother visa\b/ },
    },
    security_clearance: {
      none: { any: /^none\b|\bno clearance\b|^no\b|\bnot? (currently )?(hold|have)\b/ },
      public_trust: { any: /\bpublic trust\b/ },
      confidential: { any: /\bconfidential\b/ },
      secret: { any: /^secret\b|\b(active )?secret\b/, not: /\btop\b|\bsci\b/ },
      top_secret: { any: /\btop secret\b|\bts\b/, not: /\bsci\b/ },
      ts_sci: { any: /\bts ?sci\b|\bsci\b/ },
    },
    pronouns: {
      he_him: { any: /\bhe ?him\b/, not: /\bshe\b|\bthey\b/ },
      she_her: { any: /\bshe ?her\b/, not: /\bhe him\b|\bthey\b/ },
      they_them: { any: /\bthey ?them\b/, not: /\bhe\b|\bshe\b/ },
      declined: { any: DECLINE },
    },
    sexual_orientation: {
      heterosexual: { any: /heterosexual|straight/ },
      gay: { any: /^gay\b|\bgay\b/, not: /lesbian/ },
      lesbian: { any: /lesbian/ },
      bisexual: { any: /bisexual/ },
      asexual: { any: /asexual/ },
      queer: { any: /\bqueer\b/ },
      declined: { any: DECLINE },
    },
    transgender: {
      yes: { any: /^yes\b/ },
      no: { any: /^no\b/ },
      declined: { any: DECLINE },
    },
  };

  const DEGREES = [
    [/\b(ph ?d|doctor|doctorate|d ?phil)\b/, /\b(ph ?d|doctor|doctorate)\b/],
    [/\bmba\b/, /\bmba\b|\bmaster/],
    [/\b(m ?s|m ?a|m ?eng|m ?sc|master|masters|m ?phil)\b/, /\bmaster/],
    [/\b(b ?s|b ?a|b ?eng|b ?sc|bachelor|bachelors|b ?tech|a ?b|b ?b ?a)\b/, /\bbachelor/],
    [/\b(associate|a ?a|a ?s)\b/, /\bassociate/],
    [/\b(high school|ged|diploma)\b/, /\bhigh school|\bged\b/],
  ];

  const STATES = profile.STATES;
  const STATUS_KEYS = new Set(["work_authorized_us", "us_work_unsponsored", "us_citizen", "us_citizen_or_resident", "us_person"]);
  const ON_A_VISA = new Set(["f1_student", "h1b", "other_visa"]);
  const NAMES_A_VISA = /\bvisa\b|\b(f|h|j|l|o) ?1\b|\btn\b|\bnon ?immigrant\b/;
  const PRONOUN_WORDS = { he_him: "he/him", she_her: "she/her", they_them: "they/them" };


  /**
   * The one index whose label passes `test`, or -1 for none or several.
   * Options whose words are the same are one answer, and the first of them
   * is picked: Workday's How Did You Hear About Us? search lists "LinkedIn"
   * under both Job Board and Social Media (Adobe, 2026-12-12).
   */
  function only(labels, test) {
    const hits = [];
    labels.forEach((label, i) => {
      if (test(label)) hits.push(i);
    });
    const same = (i) => labels[i] && labels[i] !== "\u0000" && labels[i] === labels[hits[0]];
    if (hits.length > 1 && hits.every(same)) return hits[0];
    return hits.length === 1 ? hits[0] : -1;
  }

  function byPattern(labels, spec) {
    return only(labels, (w) => spec.any.test(w) && !(spec.not && spec.not.test(w)));
  }

  /** Free text against option labels: equal, then a unique prefix, then a unique containment. */
  function byText(labels, value) {
    const want = words(value);
    if (!want) return -1;
    let i = only(labels, (w) => w === want);
    if (i >= 0) return i;
    i = only(labels, (w) => w.replace(/ /g, "") === want.replace(/ /g, ""));
    if (i >= 0) return i;
    i = only(labels, (w) => w.startsWith(want + " ") || want.startsWith(w + " "));
    if (i >= 0) return i;
    if (want.length >= 4) return only(labels, (w) => w.includes(want));
    return -1;
  }

  function otherNames(key, value) {
    return (key === "field_of_study" && MAJOR_NAMES[words(value)]) || [];
  }

  function workdayMajors(key, value) {
    return key === "field_of_study" && CS_SAVED.includes(words(value)) ? WORKDAY_MAJORS : [];
  }

  function chooseState(labels, value) {
    const want = words(value);
    const full = STATES[want] || want;
    const abbr = Object.keys(STATES).find((k) => STATES[k] === full);
    let i = only(labels, (w) => w === full || (abbr && w === abbr));
    if (i >= 0) return i;
    return only(labels, (w) => w.startsWith(full + " ") || (abbr && (w.startsWith(abbr + " ") || w.endsWith(" " + abbr))));
  }

  /**
   * A place ("Stony Brook, NY") among options such as "Stony Brook, New
   * York, United States": the option must start with the city and, when
   * the state is known, name it (in full or abbreviated).
   */
  function chooseLocation(labels, value, facts) {
    const parts = String(value).split(",").map((p) => p.trim()).filter(Boolean);
    const city = words(parts[0] || "");
    if (!city) return -1;
    const stateWords = words(parts[1] || facts.state || "");
    const full = STATES[stateWords] || stateWords;
    const abbr = Object.keys(STATES).find((k) => STATES[k] === full) || "";
    const names = [full, abbr].filter(Boolean).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const state = names.length ? new RegExp(`\\b(${names.join("|")})\\b`) : null;
    // The state straight after the city first: "Stony Brook University, New
    // York" also starts with the city and names the state (live Greenhouse,
    // 2026-12-13).
    if (names.length) {
      const next = new RegExp(`^ (${names.join("|")})\\b`);
      const exact = only(labels, (w) => w.startsWith(city + " ") && next.test(w.slice(city.length)));
      if (exact >= 0) return exact;
    }
    return only(labels, (w) => (w === city || w.startsWith(city + " ")) && (!state || state.test(w.slice(city.length))));
  }

  const METRO = /^( city)?( metro(politan)?( area| region)?| area)$/;
  const chooseMetro = (labels, city) => only(labels, (w) => {
    const name = w.replace(/^(the )?(greater )?/, "");
    return name.startsWith(city) && METRO.test(name.slice(city.length));
  });

  const UPSTATE = /^(buffalo|rochester|syracuse|albany|ithaca|utica|binghamton|vestal|schenectady|troy|saratoga springs|plattsburgh|niagara falls|oswego|potsdam|canton|elmira|geneseo|brockport|cortland|oneonta|fredonia)$/;
  function nearNewYorkCity(value, facts = {}) {
    const parts = String(value).split(",").map(words);
    return /^(ny|new york)$/.test(parts[1] || words(facts.state || "")) && !UPSTATE.test(parts[0]);
  }

  const BOROUGH = /^(the )?(brooklyn|queens|bronx|manhattan|staten island)$/;

  function inNewYorkCity(value, facts = {}) {
    const [city, state] = String(value).split(",").map(words);
    return BOROUGH.test(city || "") && /^(ny|new york)$/.test(state || words(facts.state || ""));
  }

  function choosePlace(labels, value, facts) {
    const own = chooseLocation(labels, value, facts);
    if (own >= 0) return own;
    const metro = chooseMetro(labels, inNewYorkCity(value, facts) ? "new york" : words(String(value).split(",")[0]));
    if (metro >= 0 || !inNewYorkCity(value, facts)) return metro;
    const city = chooseLocation(labels, "New York City, NY", facts);
    return city >= 0 ? city : chooseLocation(labels, "New York, NY", facts);
  }

  const US_NAMES = /^(the )?(united states( of america)?|usa|us|u s a|u s)( \(?(usa|us|u s a|u s)\)?)?$/;

  function chooseCountry(labels, value) {
    const want = words(value);
    return only(labels, (w) => w === want || (US_NAMES.test(want) && US_NAMES.test(w)));
  }

  /**
   * A phone country code ("+1") in a list of codes or countries: the option
   * that shows the code ("United States (+1)", "+44"), the saved country's
   * when several share it ("Canada (+1)"), else the option naming the
   * code's country.
   */
  function chooseDialCode(options, real, value, facts) {
    const code = String(value).replace(/\D/g, "");
    if (!code) return -1;
    const shows = new RegExp(`\\+\\s*${code}(?!\\d)|^\\(?${code}\\)?$|\\(${code}\\)`);
    const hits = [];
    options.forEach((o, i) => {
      if (real[i] !== "\u0000" && shows.test(String(o.label || "").trim())) hits.push(i);
    });
    const names = real.map((w) => w.replace(/\b\d+\b/g, " ").replace(/\s+/g, " ").trim());
    const saved = facts.phone_country_name ? chooseCountry(names, facts.phone_country_name) : -1;
    if (saved >= 0) return saved;
    if (hits.length === 1) return hits[0];
    const named = Object.entries(profile.DIAL).filter(([, c]) => c === code).map(([name]) => name);
    const mine = facts.country && named.includes(words(facts.country)) ? facts.country : named[0];
    const country = mine || facts.country;
    if (!country) return -1;
    const pool = hits.length ? hits : names.map((_, i) => i);
    const at = chooseCountry(pool.map((i) => names[i]), country);
    return at >= 0 ? pool[at] : -1;
  }

  function degreeInitials(w) {
    const named = /\b(bachelor|master|associate)s? (?:of|in) (?:applied )?(science|arts|engineering)\b/.exec(w);
    if (named) return named[1][0] + named[2][0];
    const short = /\b([bma]) ?([sa]|eng)\b/.exec(w);
    return short ? short[1] + short[2][0] : "";
  }

  function chooseDegree(labels, value) {
    const have = words(value);
    const same = only(labels, (w) => w === have);
    if (same >= 0) return same;
    // "Master of Business Administration (M.B.A.)" and "Doctor of Medicine
    // (M.D.)" sit beside "Master's Degree" and "Doctor of Philosophy (Ph.D.)"
    // on Greenhouse's list: neither is a master's of science or a PhD
    // (persona run, 2026-12-10).
    const MBA = /\bmba\b|\bm b a\b|business administration/;
    const OTHER_DOCTOR = /\b(medicine|m d|juris|j d|law|pharmacy|dental|education|nursing practice|psychology|psy d)\b/;
    for (const [mine, theirs] of DEGREES) {
      if (!mine.test(have)) continue;
      if (/mba/.test(String(mine))) {
        const mba = only(labels, (w) => MBA.test(w));
        return mba >= 0 ? mba : only(labels, (w) => /\bmaster/.test(w));
      }
      if (/doctor/.test(String(mine)) && !OTHER_DOCTOR.test(have)) {
        const phd = only(labels, (w) => theirs.test(w) && !OTHER_DOCTOR.test(w));
        if (phd >= 0) return phd;
      }
      const level = only(labels, (w) => theirs.test(w) && !MBA.test(w));
      return level >= 0 ? level : only(labels, (w) => degreeInitials(w) !== "" && degreeInitials(w) === degreeInitials(have));
    }
    return byText(labels, value);
  }

  const HISPANIC = /\bhispanic\b|\blatin[oax]\b/;
  const NOT_HISPANIC = /\b(not|non) (of )?(hispanic|latin[oax])\b/;
  const saysHispanic = (w) => HISPANIC.test(w) && !NOT_HISPANIC.test(w);

  /**
   * Race, where forms often ask race and ethnicity in one question: there
   * "Hispanic or Latino" is an answer of its own, and every race option
   * says "(Not Hispanic or Latino)". The applicant saved both facts
   * separately (`hispanic`: yes, no, declined or unset). A Hispanic
   * applicant gets the Hispanic option (EEO counts them there whatever
   * their race), and nobody gets an option that says something about being
   * Hispanic that they didn't save.
   */
  function chooseRace(labels, value, hispanic) {
    const spec = CHOICES.race[value];
    if (!spec) return -1;
    if (value === "declined") return byPattern(labels, spec);
    if (hispanic === "yes") {
      const own = only(labels, saysHispanic);
      if (own >= 0) return own;
    }
    const named = labels.filter((w) => w && w !== "\u0000" && !DECLINE.test(w));
    if (hispanic === "no" && named.length === 2 && named.some(saysHispanic)) return only(labels, (w) => NOT_HISPANIC.test(w));
    return only(labels, (w) => spec.any.test(w) && !(spec.not && spec.not.test(w))
      && !saysHispanic(w) && (hispanic === "no" || !NOT_HISPANIC.test(w)));
  }

  const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
  const SEASONS = [null, null, "spring", "spring", "spring", "summer", "summer", "summer", "fall", "fall", "fall", null];

  /**
   * Month `m` (1-12) in a list of months: by name ("May", "Jun") or, in a
   * list of exactly twelve numbers, by number. A day list (1-31) is not one.
   */
  function chooseMonth(labels, m) {
    if (!(m >= 1 && m <= 12)) return -1;
    const named = only(labels, (w) => w.length >= 3 && MONTHS[m - 1].startsWith(w));
    if (named >= 0) return named;
    const numbers = labels.filter((w) => /^\d{1,2}$/.test(w));
    if (numbers.length !== 12) return -1;
    return only(labels, (w) => /^\d{1,2}$/.test(w) && Number(w) === m);
  }

  /**
   * The option to pick for fact `key` with value `value` among `options`
   * (each {label}). Answers its index, or -1 to leave the field alone.
   * `facts` is the applicant's other facts, for answers that depend on two
   * (race and Hispanic or Latino).
   */
  function initials(name) {
    return name.split(/[^A-Za-z]+/).filter((w) => w && !/^(of|the|and|at|for|in)$/i.test(w)).map((w) => w[0].toUpperCase()).join("");
  }

  function chooseAddressPart(key, value, options, facts) {
    const plainCounty = (w) => w.replace(/ (county|parish|borough|census area)$/, "");
    const bare = (w) => (key === "county" ? plainCounty(w) : w).replace(/^saint /, "st ");
    const want = bare(words(key === "postal_code" ? String(value).replace(/^(\d{5})-\d{4}$/, "$1") : String(value).split(",")[0]));
    const stateWords = words(facts.state || "");
    const full = STATES[stateWords] || stateWords;
    const abbr = Object.keys(STATES).find((k) => STATES[k] === full);
    const states = abbr ? [full, abbr] : [];
    let hits = [];
    options.forEach((o, index) => {
      const [first, ...rest] = String(o.label || "").split(",").map(words);
      if (bare(first) !== want || (rest.length && states.length && !rest.some((w) => states.includes(w)))) return;
      hits.push({ index, rest });
    });
    const narrow = (named) => {
      const kept = named ? hits.filter((h) => h.rest.some((w) => plainCounty(w) === named)) : [];
      if (kept.length) hits = kept;
    };
    if (key === "postal_code") narrow(words(facts.city || ""));
    if (key !== "county") narrow(plainCounty(words(facts.county || "")));
    if (!abbr) narrow(stateWords);
    return hits.length === 1 ? hits[0].index : -1;
  }

  const RULED_OUT = /(?<=\S) (non|not|except|excluding|other than)\b.*$/;
  const WITHOUT_SPONSOR = /\b(no|not|without|never)\b.*\bsponsor/;

  function authorizedYes(labels, needsSponsor) {
    if (!needsSponsor) return -1;
    const sponsored = (w) => /\bsponsor/.test(w) && !WITHOUT_SPONSOR.test(w);
    return only(labels, (w) => YES.test(w) && !/\bnot (currently |legally )*(authori[sz]ed|eligible)\b/.test(w) && sponsored(w) === (needsSponsor === "yes"));
  }

  function optionWords(key, label) {
    if (key === "field_of_study") return words(label).replace(RULED_OUT, "");
    if (key !== "school") return words(label);
    return words(label.replace(/\s*\(([A-Z]{2,6})\)/, (all, short) => (initials(label.replace(all, "")) === short ? "" : all)));
  }

  function choose(key, value, options, facts = {}) {
    if (value == null || value === "" || !options || !options.length) return -1;
    const labels = options.map((o) => (isPlaceholder(o.label) ? "" : optionWords(key, o.label)));
    const real = labels.map((w) => w || "\u0000");

    if (Array.isArray(value)) value = value[0];

    if (key === "agreement") return only(real, (w) => /^(yes\b|(i )?(have read (and understand )?(and )?)?(i )?(agree|accept|consent|acknowledge|confirm)\b|(ok|okay|confirmed)$)/.test(w) && !/\b(not|no)\b/.test(w));
    if (profile.YES_NO.has(key)) {
      if (real.some((w) => /\backnowledge\b/.test(w))) return -1;
      if ((key === "us_work_unsponsored" || key === "needs_sponsorship") && real.some((w) => NO_SPONSOR.test(w)) && real.some((w) => SPONSOR.test(w) && !NO_SPONSOR.test(w))) {
        const free = key === "needs_sponsorship" ? value === "no" : value === "yes";
        if (free) return only(real, (w) => NO_SPONSOR.test(w));
        const needs = key === "needs_sponsorship" ? value : facts.needs_sponsorship;
        return needs === "yes" ? only(real, (w) => SPONSOR.test(w) && !NO_SPONSOR.test(w)) : -1;
      }
      const said = byPattern(real, CHOICES.yesno[value] || { any: /$^/ });
      const status = CHOICES.work_authorization_status[facts.work_authorization_status];
      if (said < 0 && STATUS_KEYS.has(key) && status && !real.some((w) => YES.test(w) || NO.test(w))) return byPattern(real, status);
      if (said < 0 && key === "near_or_relocate" && value === "yes") return only(real, (w) => /\b(would be|am|be) (willing|open|able) to relocat/.test(w) && !/\bnot\b/.test(w));
      if (said < 0 && key === "work_authorized_us" && value === "yes") return authorizedYes(real, facts.needs_sponsorship);
      if (said < 0 && key === "text_messages") return value === "yes" ? choose("agreement", value, options) : only(real, (w) => /^i (do not|don t|decline)\b/.test(w));
      return said;
    }

    if (key === "race") return chooseRace(real, value, facts.hispanic_latino);
    if (key === "veteran_status" && value === "not_veteran") {
      const exact = byPattern(real, CHOICES.veteran_status.not_veteran);
      // Someone who never served is not a protected veteran either.
      return exact >= 0 ? exact : byPattern(real, CHOICES.veteran_status.not_protected_veteran);
    }
    if (CHOICES[key]) {
      const said = byPattern(real, CHOICES[key][value] || { any: /$^/ });
      const outside = said < 0 && key === "work_authorization_status" && ON_A_VISA.has(value) && !real.some((w) => NAMES_A_VISA.test(w));
      return outside ? only(real, (w) => /^none of (the )?(above|these)\b/.test(w)) : said;
    }

    if (key === "phone_country") return chooseDialCode(options, real, value, facts);
    if (key === "state") return chooseState(real, value);
    if (key === "country") {
      const country = chooseCountry(real, value);
      if (country >= 0) return country;
    }
    if (key === "city" || key === "county" || key === "postal_code") {
      const part = chooseAddressPart(key, value, options, facts);
      if (part >= 0) return part;
    }
    if (key === "location" || key === "city") {
      const place = choosePlace(real, value, facts);
      if (place >= 0) return place;
      if (key === "location" && facts.country) return chooseCountry(real, facts.country);
      if (key === "city" && options.some((o) => String(o.label || "").includes(","))) return -1;
    }
    if (key === "degree" || key === "degree_completed") return chooseDegree(real, value);
    if (key === "graduation" || /_year$/.test(key)) {
      const [year, m] = String(value).split("-");
      const exact = only(real, (w) => w === year);
      if (exact >= 0 || !m) return exact;
      const named = only(real, (w) => w === `${MONTHS[m - 1]} ${year}` || w === `${MONTHS[m - 1].slice(0, 3)} ${year}`);
      return named >= 0 || !SEASONS[m - 1] ? named : only(real, (w) => w === `${SEASONS[m - 1]} ${year}`);
    }
    if (/_month$/.test(key)) return chooseMonth(real, Number(value));
    if (key === "school") {
      const name = words(value).replace(/^the /, "");
      return only(real, (w) => w.replace(/^the /, "") === name);
    }
    const others = otherNames(key, value);
    for (const name of others.length ? [value, ...others] : []) {
      const i = only(real, (w) => w === words(name));
      if (i >= 0) return i;
    }
    return byText(real, String(value));
  }

  function schoolCore(name) {
    return name
      .replace(/^the /, "")
      .replace(/\b(state university of new york|suny)\b|\bat\b/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .replace(/ university$/, "");
  }

  const CLOSEST = new Set(["school", "degree", "degree_completed", "field_of_study", "how_heard", "how_heard_detail", "location", "graduation"]);
  const PLAIN_WORDS = /^(university|college|school|institute|the|of|at|and|in|for)$/;
  const OTHER = /^(other|not listed|my [a-z]+ (is not|isn t) listed)\b/;

  function alike(a, b) {
    const own = (w) => new Set(w.split(" ").filter((x) => x && !PLAIN_WORDS.test(x)));
    const [x, y] = [own(a), own(b)];
    const shared = [...x].filter((w) => y.has(w)).length;
    return shared ? (2 * shared) / (x.size + y.size) : 0;
  }

  function closestByWords(labels, want) {
    let best = -1;
    let score = 0.5;
    labels.forEach((w, i) => {
      const now = alike(w, want);
      if (now > score || (now === score && best >= 0 && w.length < labels[best].length)) [best, score] = [i, now];
    });
    return best;
  }

  const SOURCES = [
    /\blinked ?in\b/,
    /\bjob (board|site|search)s?\b/,
    /\bsocial (media|network)/,
    /^(?!.*\badvert).*\b(online|internet)\b/,
    /\b(company|corporate|careers?) (web ?)?(site|page)\b/,
    OTHER,
    /\badvert/,
  ];

  function firstOf(labels, patterns) {
    for (const pattern of patterns) {
      const i = labels.findIndex((w) => pattern.test(w) && !/\breferral\b/.test(w));
      if (i >= 0) return i;
    }
    return -1;
  }

  function closest(key, value, options, facts = {}) {
    if (!CLOSEST.has(key) || value == null || value === "" || Array.isArray(value)) return -1;
    const labels = options.map((o) => (isPlaceholder(o.label) ? "" : optionWords(key, o.label)));
    const want = words(value);
    const other = labels.findIndex((w) => OTHER.test(w));
    if (key === "graduation") {
      const year = String(value).slice(0, 4);
      return labels.findIndex((w) => w.split(" ").includes(year));
    }
    if (key === "location") {
      const metro = nearNewYorkCity(value, facts) ? chooseMetro(labels, "new york") : -1;
      if (metro >= 0) return metro;
      const region = words(String(value).split(",")[1] || facts.state || "");
      const state = STATES[region] || region;
      const named = labels.findIndex((w) => state && w.startsWith(state) && (w === state || US_NAMES.test(w.slice(state.length + 1))));
      return named >= 0 || !Object.values(STATES).includes(state) ? named : labels.findIndex((w) => US_NAMES.test(w));
    }
    if (key === "how_heard") {
      return firstOf(labels, SOURCES);
    }
    if (key === "how_heard_detail") {
      const known = firstOf(labels, SOURCES);
      return known >= 0 ? known : labels.findIndex(Boolean);
    }
    if (key === "degree" || key === "degree_completed") {
      const level = DEGREES.find(([mine]) => mine.test(want));
      const all = level ? labels.filter((w) => (level[0].test(w) || level[1].test(w)) && (/\bmba\b/.test(want) || !/\bmba\b|\bm b a\b|business administration/.test(w))) : [];
      const own = all.filter((w) => degreeInitials(w) && degreeInitials(w) === degreeInitials(want));
      const near = own.length ? own : all;
      const status = String(facts.graduation || "") > String(facts.today || "") ? /\b(pursuing|in progress|current|currently|expected|candidate)\b/ : /\b(received|completed|earned|obtained|graduated)\b/;
      const best = (facts.graduation && facts.today && near.find((w) => status.test(w))) || near[0];
      return best ? labels.indexOf(best) : other;
    }
    if (key === "school") {
      const mine = schoolCore(want);
      const same = mine ? labels.findIndex((w) => schoolCore(w) === mine) : -1;
      if (same >= 0) return same;
      return mine && labels.some((w) => ` ${schoolCore(w)} `.includes(` ${mine} `)) ? -1 : other;
    }
    const near = closestByWords(labels, want);
    return near >= 0 ? near : other;
  }

  /**
   * The options to tick in a "select all that apply" group: what `choose`
   * picks, plus, for race, the Hispanic or Latino box when the applicant
   * saved that they are.
   */
  function chooseMany(key, value, options, facts = {}) {
    // A saved list (languages): every item the group lists, each once.
    if (Array.isArray(value) && value.length > 1) {
      const out = [];
      for (const one of value) {
        const i = choose(key, one, options, facts);
        if (i >= 0 && !out.includes(i)) out.push(i);
      }
      return out;
    }
    if (key !== "race" || value === "declined") {
      const i = choose(key, value, options, facts);
      return i < 0 ? [] : [i];
    }
    const labels = options.map((o) => (isPlaceholder(o.label) ? "\u0000" : words(o.label)));
    const out = [];
    const race = chooseRace(labels, value, "no");
    if (race >= 0 && (facts.hispanic_latino === "no" || !NOT_HISPANIC.test(labels[race]))) out.push(race);
    if (facts.hispanic_latino === "yes") {
      const own = only(labels, saysHispanic);
      if (own >= 0) out.push(own);
    }
    return out;
  }

  /** A YYYY-MM or YYYY-MM-DD fact in the format a date-ish field asks for. */
  function formatDate(value, d) {
    const [y, m, day = "01"] = String(value).split("-");
    if (!y || !m) return null;
    if (d.kind === "month" || d.inputType === "month") return `${y}-${m}`;
    if (d.kind === "date" || d.inputType === "date") return `${y}-${m}-${day}`;
    const hint = String(d.placeholder || d.label || "").toUpperCase();
    if (/YYYY-MM-DD/.test(hint)) return `${y}-${m}-${day}`;
    if (/DD\/MM\/YYYY/.test(hint)) return `${day}/${m}/${y}`;
    if (/MM\/DD\/YYYY/.test(hint)) return `${m}/${day}/${y}`;
    if (/MM\/YY(?!YY)/.test(hint)) return `${m}/${y.slice(2)}`;
    if (d.kind === "number") return /\bYEAR\b/.test(String(d.label || "").toUpperCase()) ? y : null;
    if (/YYYY/.test(hint) && !/MM/.test(hint)) return y;
    if (/\b(WHAT|WHICH) YEAR\b|\bGRADUATION YEAR\b|\bYEAR OF GRADUATION\b/.test(String(d.label || "").toUpperCase())) return y;
    if (/MM\/YYYY|MM-YYYY|\bMONTH\b.*\bYEAR\b/.test(hint)) return `${m}/${y}`;
    return `${m}/${day}/${y}`;
  }

  /**
   * The words a text-like field gets for fact `key`, or null to leave it.
   * Option-keyed facts become words only for yes/no.
   */
  /**
   * `value` cut to what the box takes: a middle initial gets one letter, and a
   * box with a maxlength gets a shorter form of the same fact (a phone's
   * digits, a link without https://, a ZIP without its +4), or null when no
   * form fits. The page's maxlength stops only typing, not a script, so a
   * longer value would go in whole and could be refused or cut by the site.
   */
  function fitBox(key, value, d) {
    const el = d && d.el;
    const max = el && Number.isInteger(el.maxLength) && el.maxLength > 0 ? el.maxLength : 0;
    if (key === "middle_name" && (/\binitial\b/.test(words(`${d.label || ""} ${d.aria || ""} ${d.placeholder || ""}`)) || (max && max <= 2))) {
      const letter = (value.match(/[A-Za-z\u00C0-\u024F]/) || [])[0];
      return letter ? letter.toUpperCase() : null;
    }
    if (!max || value.length <= max) return value;
    const shorter = [];
    if (key === "phone") {
      const digits = value.replace(/\D/g, "");
      shorter.push(digits);
      if (digits.length === 11 && digits.startsWith("1")) shorter.push(digits.slice(1));
    }
    if (/_url$/.test(key)) shorter.push(value.replace(/^https?:\/\//i, ""), value.replace(/^https?:\/\/(www\.)?/i, ""));
    if (key === "postal_code" && /^\d{5}-\d{4}$/.test(value)) shorter.push(value.slice(0, 5));
    return shorter.find((v) => v && v.length <= max) || null;
  }

  function textFor(key, facts, d) {
    const said = textForFact(key, facts, d);
    return said == null ? null : fitBox(key, String(said), d);
  }

  /**
   * The box's character limit when the saved answer has words but no form of
   * them fits it, so the panel can say how long an answer the box takes;
   * else 0.
   */
  function limitFor(key, facts, d) {
    const el = d && d.el;
    const max = el && Number.isInteger(el.maxLength) && el.maxLength > 0 ? el.maxLength : 0;
    if (!max) return 0;
    const said = textForFact(key, facts, d);
    return said != null && String(said).length > max && fitBox(key, String(said), d) == null ? max : 0;
  }

  function textForFact(key, facts, d) {
    if (key === "expected_pay") {
      // The applicant saved an hourly figure; a field asking a yearly salary
      // gets nothing rather than a conversion.
      const hourly = /\b(hour|hourly|per hour|an hour|hr)\b/.test(words(`${d.label} ${d.placeholder}`));
      return hourly && facts.expected_hourly_pay ? String(facts.expected_hourly_pay) : null;
    }
    const value = facts[key];
    if (value == null) return null;
    if (profile.YES_NO.has(key)) return value === "yes" ? "Yes" : value === "no" ? "No" : null;
    if (key === "pronouns") return PRONOUN_WORDS[value] || null;
    if (profile.CHOICE_KEYS.has(key)) return null;
    if (key === "graduation" || key === "earliest_start" || key === "today") return formatDate(value, d);
    if (Array.isArray(value)) return value.join(", ");
    return String(value);
  }

  /** The value a fact key reads from (expected_pay reads the hourly figure). */
  function factFor(key, facts) {
    if (key === "expected_pay") return facts.expected_hourly_pay;
    return facts[key];
  }

  return { choose, closest, isOther: (label) => OTHER.test(words(label)), otherNames, workdayMajors, chooseMany, textFor, limitFor, factFor, formatDate, isPlaceholder, inNewYorkCity, nearNewYorkCity, CHOICES, STATES };
});
