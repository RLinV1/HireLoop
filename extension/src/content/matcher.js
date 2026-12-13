// The field matcher: from what a form says about one field (its label, name,
// placeholder, aria and autocomplete attributes) to the profile fact it asks
// for. Pure: it reads a plain descriptor, never the DOM, so it is unit tested
// against descriptors scanned from fixture pages.
(function (root, factory) {
  const text = typeof require === "function" ? require("./text.js") : root.__jfh.text;
  const api = factory(text);
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { matcher: api });
})(globalThis, function (text) {
  "use strict";

  const { norm } = text;

  // Facts that are someone else's (a reference, an emergency contact, the
  // person who referred you): never filled with the applicant's own data.
  // (norm keeps apostrophes: "manager's" stays one word.)
  const OTHER_PERSON =
    /\b(emergency|references?|referee|referr(er|ers|ing|al|als|ed)|supervisor'?s?|manager'?s?|recruiter'?s?|parent'?s?|guardian'?s?|spouse'?s?|friend'?s?|relatives?'?|employee'?s? name|name of (the |your |a |an )?(employee|person|contact|colleague)|who (referred|told|recommended|introduced)|employee who)\b/;
  const NEVER_TOUCH =
    /\b(captcha|recaptcha|hcaptcha|turnstile|password|passcode|security code|verification code|one time code|otp|search|coupon|promo)\b/;
  // A bot trap ("honeypot"): a box people never see that only a bot fills.
  // Workday's Create Account has one labelled "Enter website. This input is
  // for robots only, do not enter if you're human." (automation id
  // beecatcher); the helper filled it with the portfolio link on a live
  // eBay posting (2026-12-11), which can get an account flagged.
  const BOT_TRAP =
    /\b(for (robots|bots)( only)?|(robots|bots) only|if you'?re (a )?human|if you are (a )?human|humans? (should|must) (not|leave)|leave (this )?(field |box )?(blank|empty)|do not (fill|enter|type)( (this|anything|in))?|honey ?pot|bee ?catcher|bot ?trap)\b/;

  // The date a form is filled in: the date beside a signature, "Today's date".
  const TODAY = /^(today'?s )?date( signed| of signature)?( mm.*)?$|\btoday'?s date\b|\bdate signed\b|\bsignature date\b|\bdate of signature\b/;
  const SIGNED_FORM = /\bself ?identification of disability\b|\bcc ?305\b|\bsignature\b/;
  const DATE_PART = /^(month|day|year|mm|dd|yy|yyyy)$/;

  // Greenhouse's education block asks "End date month" and "End date year"
  // as two lists; the same words under Employment are a past job's.
  const END_PART = /^(end|graduation|completion) (date )?(month|year)$/;
  const EDUCATION = /\b(education|school|university|college|degree)\b/;
  const LIST_KINDS = ["select", "combobox", "listbox"];

  // autocomplete tokens (HTML spec) that name a fact outright.
  const AUTOCOMPLETE = {
    "given-name": "first_name",
    "additional-name": "middle_name",
    "family-name": "last_name",
    name: "full_name",
    email: "email",
    tel: "phone",
    "tel-national": "phone",
    "street-address": "address_line1",
    "address-line1": "address_line1",
    "address-level2": "city",
    "address-level1": "state",
    "postal-code": "postal_code",
    organization: "current_company",
    "organization-title": "current_title",
    url: "portfolio_url",
  };

  // Ordered: the first rule whose pattern matches wins, so specific rules come
  // before general ones. `not` vetoes a rule; `kinds` limits it to field
  // kinds; `strict` rules skip long questions (see questiony).
  const TEXTUAL = ["text", "email", "tel", "url", "number", "textarea", "combobox", "editable", "select", "listbox"];
  const CHOICE = ["select", "radio", "checkboxes", "buttons", "combobox", "listbox", "checkbox", "text"];
  const DATE = ["text", "date", "month", "select", "combobox", "listbox"];
  // Self-identification answers are options, never words: a text box such as
  // Workday's "Employee ID (if applicable)" (id selfIdentifiedDisabilityData--employeeId)
  // must not read as the disability question (2026-12-11).
  const EEO = ["select", "radio", "checkboxes", "buttons", "combobox", "listbox", "checkbox"];
  const RULES = [
    { key: "resume", any: /\b(resume|résumé|cv|curriculum vitae)\b/, not: /\bcover\b/, kinds: ["file"] },
    { key: "cover_letter_file", any: /\bcover letter\b/, kinds: ["file"] },
    { key: "cover_letter", any: /\bcover letter\b/, kinds: ["textarea", "editable"] },

    { key: "email", any: /\b(confirm|re ?enter|repeat|verify)\b.*\be ?mail\b|\be ?mail\b.*\b(again|confirm(ation)?)\b/, kinds: TEXTUAL },
    { key: "email", any: /\be ?mail( address)?\b/, not: /\b(opt|subscribe|newsletter|marketing|notif|updates|alerts?|communications?)\b/, kinds: TEXTUAL },
    { key: "phone_country", any: /\b(country (phone )?code|phone (number )?country|dial(ing)? code|country calling)\b/ },
    { key: "phone_type", any: /\b(phone (device )?type|type of phone)\b/ },
    { key: "phone", any: /\b(phone|mobile|cell( ?phone)?|telephone|tel)\b/, not: /\bextension\b|\bext\b/, kinds: TEXTUAL },

    { key: "preferred_name", any: /\b(preferred|nick ?name|known as|chosen)\b.*\bname\b|\bnick ?name\b/ },
    { key: "first_name", any: /\b(first|given|fore) ?name\b|\bfname\b|\bfirstname\b/, kinds: TEXTUAL },
    { key: "middle_name", any: /\bmiddle (name|initial)\b/, kinds: TEXTUAL },
    { key: "last_name", any: /\b(last|family|sur) ?name\b|\bsurname\b|\blname\b|\blastname\b/, kinds: TEXTUAL },
    {
      key: "full_name",
      any: /^(your |full |legal |candidate |applicant |full legal )?name$|\bfull (legal )?name\b|\b(candidate|applicant) name\b|^name\b(?!.*\b(company|school|employer|university|college|organi[sz]ation|file|user)\b)/,
      not: /\b(company|school|employer|university|college|organi[sz]ation|file|user ?name|business|account|project|team|job)\b|\bpronounc/,
      kinds: TEXTUAL,
    },

    { key: "linkedin_url", any: /\blinked ?in\b/, kinds: TEXTUAL },
    { key: "github_url", any: /\bgit ?hub\b/, kinds: TEXTUAL },
    { key: "x_url", any: /\btwitter\b|\bx (profile|handle|url|account)\b/, kinds: TEXTUAL },
    { key: "portfolio_url", any: /\b(portfolio|personal (web ?site|site|url|page)|web ?site|blog|home ?page)\b/, kinds: TEXTUAL },
    { key: "other_url", any: /\bother (web ?site|url|link|profile)\b/, kinds: TEXTUAL },

    { key: "address_line2", any: /\baddress (line )?2\b|\b(apt|apartment|suite|unit)\b/ },
    { key: "address_line1", any: /\b(street|address (line )?1|mailing address|home address|street address)\b|^address$|\baddress line\b/, not: /\be ?mail\b|\bip\b|\bweb\b/, kinds: TEXTUAL },
    { key: "postal_code", any: /\b(zip|postal|post ?code|zip ?code|postcode)\b/ },
    // "Are you currently located in the US?" (Greenhouse, Discord 2026-12-13): a yes or no, not a place.
    { key: "located_in_us", any: /\b(located|living|based|resid(e|ing)|live)\b.*\bin the (us|u s|usa|u s a|united states)\b/, not: /\brelocat|\bwilling\b/, kinds: CHOICE },
    { key: "country", strict: true, any: /\bcountry\b/, not: /\bcitizen|\bnational/ },
    { key: "state", strict: true, any: /\b(state|province|region)\b/, not: /\b(united states|statement|city)\b/ },
    {
      key: "location",
      strict: true,
      any: /\blocation\b|\bwhere (are you|do you)( currently)? (located|live|based|reside)\b|\bcurrent (city|location|residence)\b|\bcity (and|&) state\b|\bcity state\b|\bbased in\b/,
      not: /\b(prefer|preferred|desired|willing|relocat|office|work location|job location)\b/,
    },
    { key: "city", strict: true, any: /\bcity\b|\btown\b/, not: /\b(state|country)\b/, kinds: TEXTUAL },

    { key: "work_authorized_us", any: /\b(legally )?(authori[sz]ed|eligible|entitled|permitted|able) to work\b|\bwork authori[sz]ation\b|\bright to work\b|\bwork permit\b/, not: /\b(canada|canadian|united kingdom|uk|britain|europe|eu|australia|india|germany|france|singapore|mexico|brazil|ireland|israel|japan)\b|\bsponsor/, kinds: CHOICE },
    { key: "needs_sponsorship", any: /\bsponsor(ship)?\b|\b(require|need)\b.*\bvisa\b|\bvisa\b.*\b(require|need)\b/, kinds: CHOICE },
    { key: "work_authorization_status", any: /\b(citizenship|visa|immigration|work authori[sz]ation|residency) status\b|\bcitizenship\b/, not: /\bcountr(y|ies)\b/, kinds: ["select", "radio", "combobox", "listbox", "buttons"] },
    { key: "citizenship_countries", any: /\bcountr(y|ies) of citizenship\b|\bcitizen of which\b|\bnationality\b/ },
    { key: "security_clearance", any: /\bclearance\b/, kinds: CHOICE },
    { key: "willing_to_relocate", any: /\brelocat/, kinds: CHOICE },
    { key: "onsite_ok", any: /\b(on ?site|in (the )?office|in person|hybrid|commut)/, kinds: CHOICE },
    { key: "age_18_or_over", any: /\b(18|eighteen)( years)?( of age)?( or older| or over)?\b|\bat least 18\b|\bover 18\b|\blegal age\b/, kinds: CHOICE },
    { key: "pronouns", any: /\bpronoun/, kinds: EEO },
    { key: "transgender", any: /\btransgender\b|\btrans\b/, kinds: EEO },
    { key: "sexual_orientation", any: /\bsexual orientation\b|\borientation\b/, kinds: EEO },
    { key: "gender", any: /\bgender\b|\bsex\b/, not: /\btransgender\b|\borientation\b/, kinds: EEO },
    { key: "hispanic_latino", any: /\bhispanic\b|\blatin[oax]\b/, not: /\brace\b/, kinds: EEO },
    { key: "race", any: /\brace\b|\bethnicit(y|ies)\b|\bracial\b/, kinds: EEO },
    { key: "veteran_status", any: /\bveteran\b|\bmilitary\b|\barmed forces\b|\bprotected vet/, kinds: EEO },
    { key: "disability_status", any: /\bdisabilit(y|ies)\b|\bdisabled\b/, kinds: EEO },

    { key: "current_company", strict: true, any: /\b(current|present|most recent|latest) (company|employer|organi[sz]ation)\b|^(company|employer|organi[sz]ation)( name)?$|^org$/, kinds: TEXTUAL },
    { key: "current_title", strict: true, any: /\b(current|present|most recent|latest) (job )?(title|role|position)\b|^(job )?title$|^job function$|^position( title)?$|\bheadline\b/, kinds: TEXTUAL },
    // A long question naming the school ("Which university are you currently attending or did you last attend?", Lever, Palantir 2026-12-13).
    { key: "school", any: /\b(which|what) (university|college|school)\b.*\battend/, kinds: ["select", "combobox", "listbox", "text"] },
    { key: "school", strict: true, any: /\b(school|university|college|institution)( name)?\b/, not: /\bhigh school diploma\b/, kinds: TEXTUAL },
    { key: "degree", any: /\bdegree\b|\blevel of education\b|\beducation level\b|\bhighest (level of )?education\b/, not: /\bdegree of\b|\bgraduat|\b(completion|grad) (date|year)\b/ },
    { key: "field_of_study", strict: true, any: /\b(major|field of study|discipline|area of study|concentration|course of study|program of study|degree program)\b|^program$/ },
    { key: "gpa", any: /\bgpa\b|\bgrade point\b/, kinds: TEXTUAL },
    // "Year of High School Graduation" (Lever, Palantir 2026-12-13) isn't the degree's.
    { key: "graduation", any: /\bgraduat|\b(expected )?(completion|grad) (date|year)\b|\bclass of\b/, not: /\bhigh ?school\b|\bsecondary school\b|\bged\b/, kinds: DATE },
    { key: "earliest_start", any: /\b(start date|available (to )?start|earliest (start|available)|when can you start|availability date)\b/, kinds: DATE },
    { key: "expected_pay", any: /\b(salary|compensation|pay|hourly rate|wage|rate) (expectation|requirement|range|desired)s?\b|\b(desired|expected) (salary|pay|compensation|hourly rate|rate)\b/ },
    // "Language Skill(s) (Check all that apply)" (Lever, Palantir 2026-12-13); never programming languages.
    { key: "languages", any: /\blanguages?\b.*\b(speak|fluent|proficien)|\b(speak|fluent)\b.*\blanguages?\b|\blanguage skills?\b|^languages?( spoken)?$/, not: /\b(programming|coding|computer|software|scripting|query)\b/ },
    { key: "how_heard", any: /\bhow (did )?you (hear|heard|find|found|learn|learned)\b|\bhear(d)? about\b|\bsource\b|\breferred\b/ },
  ];

  // A field with one of these words in its label is a consent or
  // attestation: the applicant ticks it themselves.
  const CONSENT = /\b(agree|consent|acknowledge|certify|attest|accept|terms|privacy|policy|confirm that|i understand|declare)\b/;
  const QUESTION_WORDS = /\?|\b(why|describe|tell us|explain|what|how|share|please provide|briefly|example|anything else|additional information)\b/;

  /** Everything the form says about a field, split by how much we trust it. */
  function hay(d) {
    const primary = norm([d.label, d.aria].filter(Boolean).join(" "));
    const secondary = norm([d.name, d.id, d.automation, d.placeholder].filter(Boolean).join(" "));
    return { primary, secondary, all: `${primary} ${secondary}`.trim() };
  }

  function allowed(rule, d) {
    return !rule.kinds || rule.kinds.includes(d.kind);
  }

  // A long question ("What is your notice period at your current
  // employer?") mentions nouns that name facts without asking for them; the
  // `strict` rules don't read such a label.
  function questiony(primary) {
    // "Please list your active license number(s) and state(s)." asks for
    // words, not the applicant's state (persona run, 2026-12-10).
    return (primary.includes("?") && primary.length > 40) || /^(please )?(list|describe|explain|provide|tell us|share)\b/.test(primary);
  }

  function firstRule(textToTest, d, all) {
    if (!textToTest) return null;
    const skipStrict = questiony(norm(d.label || ""));
    for (const rule of RULES) {
      if (!allowed(rule, d)) continue;
      if (rule.strict && skipStrict) continue;
      if (!rule.any.test(textToTest)) continue;
      if (rule.not && rule.not.test(all)) continue;
      return rule;
    }
    return null;
  }

  /**
   * Which fact a field asks for. Answers {key, via} where key is a fact key,
   * "question" (a written question to draft), "consent" (the applicant ticks
   * it), "never" (passwords, captchas, search) or null (unknown).
   */
  function match(d) {
    const h = hay(d);
    if (NEVER_TOUCH.test(h.all) || d.kind === "password") return { key: "never", via: "rule" };
    if (BOT_TRAP.test(h.all)) return { key: "never", via: "bot-trap" };

    if (d.kind === "file") {
      // Ashby's "Autofill from resume" box reads the file and overwrites the
      // form with its own guesses; HireLoop fills the fields itself.
      if (d.siteAutofill || /\bauto-?fill\b/.test(h.primary)) return { key: null, via: "site-autofill" };
      const rule = firstRule(h.primary, d, h.all) || firstRule(h.secondary, d, h.all);
      if (rule) return { key: rule.key, via: "label" };
      // A lone file input on a form, labelled "Attach" or not at all, is
      // usually the resume; anything naming another document is not.
      if (!/\b(transcript|portfolio|photo|picture|image|avatar|writing sample|other|additional|supporting)\b/.test(h.all)) {
        return { key: "resume", via: "guess" };
      }
      return { key: null, via: "none" };
    }

    // One box of a date split in parts ("Month", "Year"): which date it is
    // lives in a heading this field doesn't carry, and an id such as
    // "startDate" is as often a past job's start as the applicant's.
    if (DATE_PART.test(h.primary)) return { key: null, via: "date-part" };
    const part = END_PART.exec(h.primary);
    if (part) {
      // Only "End date" needs the Education heading: "Graduation year" and
      // "Completion year" name the school's date wherever they stand.
      if (part[1] === "end" && !EDUCATION.test(norm(d.section || ""))) return { key: null, via: "date-part" };
      // A year goes in a list or a box (live Greenhouse asks it in a number
      // box); a month only in a list, since a box's format is unknown.
      if (part[3] === "year" && (LIST_KINDS.includes(d.kind) || d.kind === "number" || d.kind === "text")) return { key: "graduation_year", via: "section" };
      if (part[3] === "month" && LIST_KINDS.includes(d.kind)) return { key: "graduation_month", via: "section" };
      return { key: null, via: "date-part" };
    }

    if (OTHER_PERSON.test(h.primary) || OTHER_PERSON.test(h.secondary)) {
      // A written question about someone else is still drafted on request
      // (and reviewed); a short field about them is never filled.
      return isQuestion(d, h) && (d.kind === "textarea" || d.kind === "editable") ? { key: "question", via: "shape" } : { key: null, via: "other-person" };
    }

    if (d.kind === "checkbox" && CONSENT.test(h.primary)) return { key: "consent", via: "rule" };

    // The name and date at the foot of a disability self-identification form
    // (CC-305; Lever and Workday) sign it: the applicant's to give
    // (live Lever, Palantir 2026-12-13). Its yes or no question is still asked.
    // Today's date goes in the box for it, the one beside a signature too.
    if (["text", "date"].includes(d.kind) && TODAY.test(h.primary)) return { key: "today", via: "label" };
    // How the applicant says their name: only they know it, so the AI
    // doesn't draft it (live Lever, 2026-12-13).
    if (/\bpronounc/.test(h.all)) return { key: null, via: "personal" };
    if (!EEO.includes(d.kind) && (SIGNED_FORM.test(norm(d.section || "")) || /\bsignature\b/.test(h.all))) return { key: null, via: "signature" };

    const tokens = String(d.autocomplete || "").toLowerCase().split(/\s+/).filter(Boolean);
    for (const token of tokens) {
      if (token === "off" || token === "on") continue;
      const key = AUTOCOMPLETE[token];
      if (key) return { key, via: "autocomplete" };
    }

    // The label first: a person reads it, so the form has to get it right.
    // Long labels are questions; their incidental words don't make a fact.
    const labelIsLong = h.primary.length > 120;
    let rule = labelIsLong ? null : firstRule(h.primary, d, h.all);
    if (rule) return { key: rule.key, via: "label" };
    rule = firstRule(h.secondary, d, h.all);
    if (rule && !(labelIsLong && QUESTION_WORDS.test(h.primary))) return { key: rule.key, via: "attribute" };
    if (labelIsLong) {
      rule = firstRule(h.primary, d, h.all);
      if (rule && CHOICE.includes(d.kind) && d.kind !== "text") return { key: rule.key, via: "label" };
    }

    if (d.kind === "checkbox" && CONSENT.test(h.all)) return { key: "consent", via: "rule" };
    if (isQuestion(d, h)) return { key: "question", via: "shape" };
    return { key: null, via: "none" };
  }

  /** A written question: a free-text box whose label asks something. */
  function isQuestion(d, h) {
    if (d.kind === "textarea" || d.kind === "editable") return h.primary.length > 0 || h.secondary.length > 0;
    if (d.kind === "text") return h.primary.length >= 25 && QUESTION_WORDS.test(h.primary);
    // "How many years of relevant work experience do you have?" in a number
    // box: the AI answers it from the resume with a number.
    if (d.kind === "number") return h.primary.length >= 15 && QUESTION_WORDS.test(h.primary);
    return false;
  }

  return { match, RULES, AUTOCOMPLETE, hay };
});
