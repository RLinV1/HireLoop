// The applicant's facts as the filler needs them: one flat map from fact key
// to value, built from GET /autofill/me. Every value comes from what the
// applicant saved; a fact they have not saved is absent, and its field stays
// blank and is flagged. Two facts are worked out from saved ones (a middle
// name from a three-word full name, a phone country code from the phone or
// the country) and named in `to_check`, so the fill marks them to check.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.__jfh = Object.assign(root.__jfh || {}, { profile: api });
})(globalThis, function () {
  "use strict";

  const month = (value) => (value ? String(value).slice(0, 7) : null);

  function present(entry) {
    return entry.end_kind === "present";
  }

  function studentNow(school) {
    if (!school || !school.end_kind) return null;
    if (school.end_kind === "month") return "no";
    const end = month(school.end_month);
    return school.end_kind === "expected" && end && end < new Date().toISOString().slice(0, 7) ? null : "yes";
  }

  function finishedDegree(entries) {
    const done = entries.filter((e) => e.section === "education" && e.degree && e.end_kind === "month");
    done.sort((a, b) => String(b.end_month || "").localeCompare(String(a.end_month || "")));
    return done.length ? done[0].degree : null;
  }

  /** The education entry a form asks about: one still under way, else the one that ended last. */
  function currentEducation(entries) {
    const schools = entries.filter((e) => e.section === "education");
    if (!schools.length) return null;
    const ongoing = schools.filter((e) => e.end_kind === "expected" || e.end_kind === "present");
    const pool = ongoing.length ? ongoing : schools;
    return pool.slice().sort((a, b) => String(month(b.end_month) || "9999").localeCompare(String(month(a.end_month) || "9999")))[0];
  }

  // US states and DC, by postal code, in the words text.words() gives.
  /** Today's date where the applicant is, YYYY-MM-DD. */
  function todayLocal(now = new Date()) {
    const pad = (n) => String(n).padStart(2, "0");
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  }

  const STATES = {
    al: "alabama", ak: "alaska", az: "arizona", ar: "arkansas", ca: "california", co: "colorado",
    ct: "connecticut", de: "delaware", dc: "district of columbia", fl: "florida", ga: "georgia",
    hi: "hawaii", id: "idaho", il: "illinois", in: "indiana", ia: "iowa", ks: "kansas", ky: "kentucky",
    la: "louisiana", me: "maine", md: "maryland", ma: "massachusetts", mi: "michigan", mn: "minnesota",
    ms: "mississippi", mo: "missouri", mt: "montana", ne: "nebraska", nv: "nevada", nh: "new hampshire",
    nj: "new jersey", nm: "new mexico", ny: "new york", nc: "north carolina", nd: "north dakota",
    oh: "ohio", ok: "oklahoma", or: "oregon", pa: "pennsylvania", ri: "rhode island", sc: "south carolina",
    sd: "south dakota", tn: "tennessee", tx: "texas", ut: "utah", vt: "vermont", va: "virginia",
    wa: "washington", wv: "west virginia", wi: "wisconsin", wy: "wyoming", pr: "puerto rico",
  };

  const US = /^(u\.?s\.?(a\.?)?|united states( of america)?)$/i;

  function usState(written) {
    const w = String(written || "").trim().toLowerCase().replace(/\s+\d{5}(-\d{4})?$/, "");
    return Boolean(STATES[w] || Object.values(STATES).includes(w));
  }

  /**
   * "Stony Brook, NY" -> city and state, only when the location has exactly
   * that shape. A US state names the country too: "NY" is in the United
   * States, as the server's engine profile reads it (engine_profile.home_place).
   */
  function splitLocation(location) {
    if (!location) return {};
    const parts = String(location).split(",").map((p) => p.trim()).filter(Boolean);
    if (parts.length !== 2 && parts.length !== 3) return {};
    const written = parts[2] || null;
    const country = written ? (US.test(written) ? "United States" : written) : usState(parts[1]) ? "United States" : null;
    return { city: parts[0], state: parts[1], country };
  }

  // Dial codes by country, as text.words() gives the name. A code not here
  // is still read from a phone written with it ("+421 2 ...").
  const DIAL = {
    "united states": "1", "united states of america": "1", usa: "1", us: "1", canada: "1",
    "united kingdom": "44", uk: "44", england: "44", scotland: "44", wales: "44", ireland: "353",
    india: "91", china: "86", japan: "81", "south korea": "82", korea: "82", germany: "49",
    france: "33", spain: "34", italy: "39", netherlands: "31", belgium: "32", switzerland: "41",
    austria: "43", sweden: "46", norway: "47", denmark: "45", finland: "358", poland: "48",
    portugal: "351", greece: "30", israel: "972", turkey: "90", australia: "61", "new zealand": "64",
    singapore: "65", malaysia: "60", indonesia: "62", philippines: "63", vietnam: "84", thailand: "66",
    "hong kong": "852", taiwan: "886", pakistan: "92", bangladesh: "880", "sri lanka": "94", nepal: "977",
    "united arab emirates": "971", uae: "971", "saudi arabia": "966", qatar: "974", egypt: "20",
    nigeria: "234", kenya: "254", ghana: "233", "south africa": "27", mexico: "52", brazil: "55",
    argentina: "54", chile: "56", colombia: "57", peru: "51", ukraine: "380", romania: "40",
    "czech republic": "420", czechia: "420", hungary: "36", russia: "7",
  };
  const CODES = new Set(Object.values(DIAL));
  const countryWords = (c) => String(c || "").toLowerCase().replace(/[^\p{L} ]+/gu, " ").replace(/\s+/g, " ").trim();

  /**
   * The phone's country code, "+44", and where it came from: a number written
   * with + or 00 says it (the digits before the first space or dash, else a
   * known code it starts with); otherwise the saved country does. Null when
   * neither says.
   */
  function dialCode(phone, country) {
    const raw = String(phone || "").trim();
    const intl = /^(?:\+|00)\s*(.*)$/.exec(raw);
    if (intl) {
      const head = /^\(?(\d{1,3})\)?(?=[\s.\-)])/.exec(intl[1]);
      if (head) return { code: `+${head[1]}`, from: "phone" };
      const digits = intl[1].replace(/\D/g, "");
      const known = [1, 2, 3].map((n) => digits.slice(0, n)).find((c) => digits.length > c.length && CODES.has(c));
      return known ? { code: `+${known}`, from: "phone" } : null;
    }
    const code = DIAL[countryWords(country)];
    return code ? { code: `+${code}`, from: "country" } : null;
  }

  // Short names a country list spells out in full.
  const FULL_NAME = {
    usa: "united states", us: "united states", "united states of america": "united states",
    uk: "united kingdom", england: "united kingdom", scotland: "united kingdom", wales: "united kingdom",
    uae: "united arab emirates", korea: "south korea", czechia: "czech republic",
  };
  const titleCase = (w) => w.replace(/\b\p{L}/gu, (c) => c.toUpperCase());

  /**
   * The country a dial code ("+44") is typed as into a searchable country
   * code list ("United Kingdom"): the saved country when it has that code
   * (so +1 in Toronto is Canada), else the code's first country. Null for a
   * code not in the list.
   */
  function dialCountry(code, country) {
    const digits = String(code || "").replace(/\D/g, "");
    if (!digits) return null;
    const own = countryWords(country);
    const name = DIAL[own] === digits ? own : Object.keys(DIAL).find((n) => DIAL[n] === digits);
    return name ? titleCase(FULL_NAME[name] || name) : null;
  }

  /**
   * The phone number without the dial code it is written with ("+44 20 7946
   * 0958" with "+44" is "20 7946 0958"), for a phone box beside a separate
   * country code box. Null when the number doesn't start with that code.
   */
  function nationalNumber(phone, code) {
    const digits = String(code || "").replace(/\D/g, "");
    if (!digits) return null;
    const lead = new RegExp(`^(?:\\+|00)\\s*\\(?${digits}\\)?(?:[\\s.\\-)]+|(?=\\d))(?:\\(0\\)\\s*)?`);
    const raw = String(phone || "").trim();
    const written = dialCode(raw, null);
    if (!lead.test(raw) || !written || written.code !== `+${digits}`) return null;
    const rest = raw.replace(lead, "").trim();
    return rest.replace(/\D/g, "").length >= 4 ? rest : null;
  }

  /**
   * A phone country the applicant saved on their profile (`phone_country`,
   * once the server has it): "+44", "44", "United Kingdom" or "United
   * Kingdom (+44)". Null when absent or unreadable.
   */
  function savedDial(saved) {
    const raw = String(saved || "").trim();
    if (!raw) return null;
    const plus = /^\+?\s*(\d{1,4})$/.exec(raw) || /\+\s*(\d{1,4})\b/.exec(raw);
    const name = countryWords(raw.replace(/\+?\s*\d+/g, " "));
    const code = plus ? plus[1] : DIAL[name];
    if (!code) return null;
    return { code: `+${code}`, from: "saved", country: DIAL[name] === code ? titleCase(FULL_NAME[name] || name) : (/^(.+?)\s*\(\+/.exec(raw) || [])[1] || null };
  }

  const SUFFIX = /^(jr|sr|ii|iii|iv|v|phd|md|esq)\.?$/i;

  /**
   * The middle of a saved full name of three or more words, when no middle
   * name is saved: what is left once the saved first and last names (or the
   * first and last words) are taken off. Null when the full name doesn't
   * start and end with the saved first and last names.
   */
  function middleFrom(p) {
    if (String(p.middle_name || "").trim() || !p.full_name || /[,()"]/.test(p.full_name)) return null;
    const parts = String(p.full_name).trim().split(/\s+/);
    while (parts.length > 2 && SUFFIX.test(parts[parts.length - 1])) parts.pop();
    if (parts.length < 3) return null;
    const same = (a, b) => a.length === b.length && a.every((w, i) => w.toLowerCase() === b[i].toLowerCase());
    const first = p.first_name ? String(p.first_name).trim().split(/\s+/) : parts.slice(0, 1);
    const last = p.last_name ? String(p.last_name).trim().split(/\s+/) : parts.slice(-1);
    if (!same(parts.slice(0, first.length), first) || !same(parts.slice(parts.length - last.length), last)) return null;
    const middle = parts.slice(first.length, parts.length - last.length);
    return middle.length ? middle.join(" ") : null;
  }

  const CITIZEN_OR_RESIDENT = new Set(["us_citizen", "permanent_resident"]);

  function statusSays(status, yes) {
    return status ? (yes(status) ? "yes" : "no") : null;
  }

  function unsponsored(authorized, sponsorship) {
    if (authorized === "no" || sponsorship === "yes") return "no";
    return authorized === "yes" && sponsorship === "no" ? "yes" : null;
  }

  function fullAddress(line1, place, zip) {
    return line1 && place.city && place.state && zip ? `${line1}, ${place.city}, ${place.state} ${zip}` : null;
  }

  function compact(map) {
    const out = {};
    for (const [key, value] of Object.entries(map)) {
      if (value === null || value === undefined || value === "") continue;
      if (Array.isArray(value) && value.length === 0) continue;
      out[key] = value;
    }
    return out;
  }

  const BOROUGH_COUNTIES = { brooklyn: "Kings", queens: "Queens", bronx: "Bronx", "the bronx": "Bronx", manhattan: "New York", "staten island": "Richmond" };
  function boroughCounty(place) {
    return /^(ny|new york)$/i.test(place.state || "") ? BOROUGH_COUNTIES[(place.city || "").toLowerCase()] : undefined;
  }

  /** The flat fact map for one GET /autofill/me answer. */
  function fullLink(link) {
    return /^[\w-]+(\.[\w-]+)+([/?#]|$)/.test(link || "") ? `https://${link}` : link;
  }

  const linkedIn = (link) => (fullLink(link) || "").replace(/^https?:\/\/(www\.)?linkedin\.com\//i, "https://www.linkedin.com/") || link;

  function buildFacts(data) {
    const p = data.profile || {};
    const a = data.answers || {};
    const entries = (data.bank && data.bank.entries) || [];
    const current = entries.find((e) => e.section === "experience" && present(e)) || null;
    const school = currentEducation(entries);
    const place = splitLocation(p.location);
    const fullName = [p.first_name, p.middle_name, p.last_name].filter(Boolean).join(" ") || p.full_name;
    const middle = middleFrom(p);
    const dial = savedDial(p.phone_country) || dialCode(p.phone_number, place.country);
    const toCheck = {};
    if (middle) toCheck.middle_name = "Taken from the middle of your saved full name: check it";
    if (dial && dial.from !== "saved") {
      toCheck.phone_country = dial.from === "phone"
        ? "Worked out from your saved phone number: check it"
        : `Worked out from your saved country (${place.country}): check it`;
    }

    const noNeed = a.disability_status === "no";
    if (noNeed) toCheck.needs_accommodation = toCheck.accommodation_details = "Answered from your saved disability answer (no): change it if you need an accommodation";

    const home = { ...place, city: String(a.address_city || "").split(",")[0].trim() || place.city };
    return compact({
      first_name: p.first_name,
      middle_name: middle || p.middle_name,
      last_name: p.last_name,
      full_name: fullName,
      email: p.contact_email || p.email,
      phone: p.phone_number,
      phone_country: dial && dial.code,
      // The country typed into a searchable country code list.
      phone_country_name: dial && (dial.country || dialCountry(dial.code, place.country)),
      // The phone without the code a separate country code box holds.
      phone_national: dial && nationalNumber(p.phone_number, dial.code),
      phone_type: p.phone_number ? "Mobile" : null,
      linkedin_url: linkedIn(p.linkedin_url),
      github_url: fullLink(p.github_url),
      portfolio_url: fullLink(p.portfolio_url || p.other_url),
      other_url: fullLink(p.other_url),
      x_url: fullLink(a.x_url),
      location: p.location,
      work_location: p.work_location,
      city: home.city,
      state: place.state,
      country: place.country,
      // Only when the country is known: "Toronto, ON" says nothing either way.
      located_in_us: place.country ? (place.country === "United States" ? "yes" : "no") : null,
      address_line1: a.address_line1,
      postal_code: a.postal_code,
      county: a.county || boroughCounty(home),
      full_address: fullAddress(a.address_line1, home, a.postal_code),
      current_company: current && current.organization,
      current_title: (current && current.title) || p.headline,
      school: school && (school.organization || school.title),
      degree: school && school.degree,
      degree_completed: finishedDegree(entries),
      is_student: studentNow(school),
      field_of_study: school && school.field_of_study,
      gpa: school && school.gpa != null ? String(school.gpa) : null,
      graduation: school && month(school.end_month),
      graduation_year: school && month(school.end_month) ? month(school.end_month).slice(0, 4) : null,
      graduation_month: school && month(school.end_month) ? month(school.end_month).slice(5, 7) : null,
      school_start_year: school && month(school.start_month) ? month(school.start_month).slice(0, 4) : null,
      school_start_month: school && month(school.start_month) ? month(school.start_month).slice(5, 7) : null,
      job_start_year: current && month(current.start_month) ? month(current.start_month).slice(0, 4) : null,
      job_start_month: current && month(current.start_month) ? month(current.start_month).slice(5, 7) : null,
      earliest_start: a.earliest_start,
      earliest_start_year: a.earliest_start && a.earliest_start.slice(0, 4),
      earliest_start_month: a.earliest_start && a.earliest_start.slice(5, 7),
      earliest_start_day: a.earliest_start && a.earliest_start.slice(8, 10),
      today: todayLocal(),
      needs_accommodation: noNeed ? "no" : null,
      accommodation_details: noNeed ? "N/A" : null,
      applied_companies: data.applied_companies,
      past_employers: entries.filter((e) => e.section === "experience" && e.organization).map((e) => e.organization),
      work_authorized_us: a.work_authorized_us,
      needs_sponsorship: a.needs_sponsorship,
      us_work_unsponsored: unsponsored(a.work_authorized_us, a.needs_sponsorship),
      work_authorization_status: a.work_authorization_status,
      us_citizen: statusSays(a.work_authorization_status, (s) => s === "us_citizen"),
      us_citizen_or_resident: statusSays(a.work_authorization_status, (s) => CITIZEN_OR_RESIDENT.has(s)),
      us_person: statusSays(a.work_authorization_status, (s) => CITIZEN_OR_RESIDENT.has(s) || s === "asylee_refugee"),
      citizenship_countries: a.citizenship_countries,
      security_clearance: a.security_clearance,
      willing_to_relocate: a.willing_to_relocate,
      near_or_relocate: a.willing_to_relocate === "yes" ? "yes" : null,
      onsite_ok: a.onsite_ok,
      weekends_ok: a.weekends_ok,
      weeknights_ok: a.weeknights_ok,
      overtime_ok: a.overtime_ok,
      contact_current_employer: a.contact_current_employer,
      age_18_or_over: a.age_18_or_over,
      text_messages: a.text_messages,
      screeners: Object.fromEntries(SCREENERS.map((key) => [key, a[key]])),
      age_16_or_over: "yes",
      pronouns: a.pronouns,
      transgender: a.transgender,
      sexual_orientation: a.sexual_orientation,
      gender: a.gender,
      hispanic_latino: a.hispanic_latino,
      race: a.race,
      veteran_status: a.veteran_status,
      disability_status: a.disability_status,
      expected_hourly_pay: a.expected_hourly_pay != null ? String(a.expected_hourly_pay) : null,
      languages: a.languages,
      how_heard: a.how_heard || "LinkedIn",
      how_heard_detail: a.how_heard || "LinkedIn",
      skills: ((data.bank && data.bank.skills) || []).map((s) => s.name),
      // Fact key -> why the fill marks that field to check.
      to_check: Object.keys(toCheck).length ? toCheck : null,
    });
  }

  // Facts whose value is an option key, not words: a text box gets words
  // only for yes/no ones.
  const SCREENERS = [
    "relatives_at", "relative_public_official", "referred_at", "prior_government_work", "non_compete", "pending_offers",
    "involuntary_discharge", "outside_work", "criminal_record", "role_tech_stack", "enterprise_software",
  ];
  const YES_NO = new Set([
    "work_authorized_us", "needs_sponsorship", "willing_to_relocate", "onsite_ok", "age_18_or_over", "age_16_or_over", "located_in_us",
    "us_work_unsponsored", "us_citizen", "us_citizen_or_resident", "us_person", "near_or_relocate", "is_student",
    "needs_accommodation", "worked_here", "applied_here", "text_messages", "weekends_ok", "weeknights_ok", "overtime_ok", "contact_current_employer", ...SCREENERS,
  ]);
  const CHOICE_KEYS = new Set([
    ...YES_NO, "agreement", "work_authorization_status", "security_clearance", "pronouns", "transgender",
    "sexual_orientation", "gender", "hispanic_latino", "race", "veteran_status", "disability_status",
  ]);

  const doesForSite = (data, key, kept) => {
    const saved = (data.answers || {})[key];
    return saved ? saved === "yes" : kept !== false;
  };

  const EDIT_AT = Object.fromEntries(Object.entries({
    "/profile#section-work-authorization": ["work_authorized_us", "needs_sponsorship", "us_work_unsponsored", "us_citizen", "us_citizen_or_resident", "us_person", "work_authorization_status", "security_clearance"],
    "/profile#section-self-identification": ["gender", "hispanic_latino", "race", "veteran_status", "disability_status", "needs_accommodation", "pronouns", "transgender", "sexual_orientation"],
    "/profile#section-answers-availability": ["onsite_ok", "weekends_ok", "weeknights_ok", "overtime_ok", "contact_current_employer"],
    "/profile#section-answers-start-window": ["earliest_start", "earliest_start_month", "earliest_start_day", "earliest_start_year"],
    "/profile#section-answers-relocation": ["willing_to_relocate", "near_or_relocate"],
    "/profile#section-answers-address": ["address_line1", "postal_code", "county", "full_address"],
    "/profile#section-answers-languages": ["languages"],
    "/profile#section-answers-age-and-pay": ["age_18_or_over", "expected_pay"],
    "/profile#section-answers-more-about-you": ["citizenship_countries", "x_url", "how_heard", "how_heard_detail"],
    "/profile#section-answers-screener-facts": SCREENERS,
    "/profile#section-answers-software-work": ["role_tech_stack", "enterprise_software"],
    "/profile#section-answers-text-messages": ["text_messages"],
    "/profile#section-answers-every-site": ["worked_here", "applied_here"],
    "/profile#section-answers-workday": ["workday_fill_skills"],
    "/experiences#section-skills": ["skills"],
  }).flatMap(([place, keys]) => keys.map((key) => [key, place])));

  // How a fact reads to a person, for the review panel.
  const LABELS = {
    first_name: "First name", middle_name: "Middle name", last_name: "Last name", full_name: "Full name",
    preferred_name: "Preferred name", email: "Email", phone: "Phone", phone_country: "Phone country code",
    phone_type: "Phone type", linkedin_url: "LinkedIn", github_url: "GitHub", portfolio_url: "Website",
    other_url: "Other link", x_url: "X / Twitter", address_line1: "Street address", address_line2: "Address line 2",
    city: "City", state: "State", postal_code: "Postal code", county: "County", full_address: "Address", country: "Country", location: "Location", work_location: "Work location",
    current_company: "Current company", current_title: "Current title", school: "School", degree: "Degree", degree_completed: "Completed degree", is_student: "Student now",
    field_of_study: "Field of study", gpa: "GPA", graduation: "Graduation", graduation_year: "Graduation year", graduation_month: "Graduation month", school_start_year: "School start year", school_start_month: "School start month", job_start_year: "Job start year", job_start_month: "Job start month", earliest_start: "Start date", earliest_start_month: "Start month", earliest_start_day: "Start day", earliest_start_year: "Start year", today: "Today's date",
    work_authorized_us: "Work authorization", needs_sponsorship: "Sponsorship",
    us_work_unsponsored: "Work without sponsorship", us_citizen: "U.S. citizen", us_citizen_or_resident: "U.S. citizen or permanent resident",
    us_person: "U.S. person", near_or_relocate: "Relocation",
    work_authorization_status: "Citizenship / visa status", citizenship_countries: "Citizenship",
    security_clearance: "Security clearance", willing_to_relocate: "Relocation", located_in_us: "In the US", onsite_ok: "On-site work",
    weekends_ok: "Weekend work", weeknights_ok: "Weeknight work", overtime_ok: "Overtime", contact_current_employer: "Contacting your current employer",
    age_18_or_over: "18 or older", age_16_or_over: "16 or older", pronouns: "Pronouns", transgender: "Transgender",
    sexual_orientation: "Sexual orientation", gender: "Gender", hispanic_latino: "Hispanic or Latino",
    relatives_at: "Relatives at the company", relative_public_official: "Relative in public office", referred_at: "Referral",
    prior_government_work: "Government work", non_compete: "Agreements with an employer", pending_offers: "Other offers",
    involuntary_discharge: "Asked to leave a job", outside_work: "Outside work", criminal_record: "Criminal record",
    role_tech_stack: "Experience with the tech stack", enterprise_software: "Enterprise software",
    text_messages: "Text messages", worked_here: "Worked here before", applied_here: "Applied here before",
    race: "Race", veteran_status: "Veteran status", disability_status: "Disability status",
    expected_pay: "Pay expectation", languages: "Languages", how_heard: "How you heard", how_heard_detail: "How you heard, details",
    resume: "Resume", cover_letter: "Cover letter", cover_letter_file: "Cover letter file",
  };

  return { buildFacts, splitLocation, currentEducation, dialCode, dialCountry, nationalNumber, savedDial, middleFrom, DIAL, YES_NO, CHOICE_KEYS, LABELS, EDIT_AT, doesForSite, STATES };
});
