// The applicant's facts as the filler needs them: one flat map from fact key
// to value, built from GET /autofill/me. Every value comes from what the
// applicant saved; a fact they have not saved is absent, and its field stays
// blank and is flagged. Nothing here guesses.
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

  function compact(map) {
    const out = {};
    for (const [key, value] of Object.entries(map)) {
      if (value === null || value === undefined || value === "") continue;
      if (Array.isArray(value) && value.length === 0) continue;
      out[key] = value;
    }
    return out;
  }

  /** The flat fact map for one GET /autofill/me answer. */
  function buildFacts(data) {
    const p = data.profile || {};
    const a = data.answers || {};
    const entries = (data.bank && data.bank.entries) || [];
    const current = entries.find((e) => e.section === "experience" && present(e)) || null;
    const school = currentEducation(entries);
    const place = splitLocation(p.location);
    const fullName = [p.first_name, p.middle_name, p.last_name].filter(Boolean).join(" ") || p.full_name;

    return compact({
      first_name: p.first_name,
      middle_name: p.middle_name,
      last_name: p.last_name,
      full_name: fullName,
      email: p.contact_email || p.email,
      phone: p.phone_number,
      linkedin_url: p.linkedin_url,
      github_url: p.github_url,
      portfolio_url: p.portfolio_url || p.other_url,
      other_url: p.other_url,
      x_url: a.x_url,
      location: p.location,
      city: place.city,
      state: place.state,
      country: place.country,
      // Only when the country is known: "Toronto, ON" says nothing either way.
      located_in_us: place.country ? (place.country === "United States" ? "yes" : "no") : null,
      address_line1: a.address_line1,
      postal_code: a.postal_code,
      current_company: current && current.organization,
      current_title: (current && current.title) || p.headline,
      school: school && (school.organization || school.title),
      degree: school && school.degree,
      field_of_study: school && school.field_of_study,
      gpa: school && school.gpa != null ? String(school.gpa) : null,
      graduation: school && month(school.end_month),
      graduation_year: school && month(school.end_month) ? month(school.end_month).slice(0, 4) : null,
      graduation_month: school && month(school.end_month) ? month(school.end_month).slice(5, 7) : null,
      earliest_start: a.earliest_start,
      today: todayLocal(),
      work_authorized_us: a.work_authorized_us,
      needs_sponsorship: a.needs_sponsorship,
      work_authorization_status: a.work_authorization_status,
      citizenship_countries: a.citizenship_countries,
      security_clearance: a.security_clearance,
      willing_to_relocate: a.willing_to_relocate,
      onsite_ok: a.onsite_ok,
      age_18_or_over: a.age_18_or_over,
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
      how_heard: a.how_heard,
      skills: ((data.bank && data.bank.skills) || []).map((s) => s.name),
    });
  }

  // Facts whose value is an option key, not words: a text box gets words
  // only for yes/no ones.
  const YES_NO = new Set([
    "work_authorized_us", "needs_sponsorship", "willing_to_relocate", "onsite_ok", "age_18_or_over", "located_in_us",
  ]);
  const CHOICE_KEYS = new Set([
    ...YES_NO, "work_authorization_status", "security_clearance", "pronouns", "transgender",
    "sexual_orientation", "gender", "hispanic_latino", "race", "veteran_status", "disability_status",
  ]);

  // How a fact reads to a person, for the review panel.
  const LABELS = {
    first_name: "First name", middle_name: "Middle name", last_name: "Last name", full_name: "Full name",
    preferred_name: "Preferred name", email: "Email", phone: "Phone", phone_country: "Phone country code",
    phone_type: "Phone type", linkedin_url: "LinkedIn", github_url: "GitHub", portfolio_url: "Website",
    other_url: "Other link", x_url: "X / Twitter", address_line1: "Street address", address_line2: "Address line 2",
    city: "City", state: "State", postal_code: "Postal code", country: "Country", location: "Location",
    current_company: "Current company", current_title: "Current title", school: "School", degree: "Degree",
    field_of_study: "Field of study", gpa: "GPA", graduation: "Graduation", graduation_year: "Graduation year", graduation_month: "Graduation month", earliest_start: "Start date", today: "Today's date",
    work_authorized_us: "Work authorization", needs_sponsorship: "Sponsorship",
    work_authorization_status: "Citizenship / visa status", citizenship_countries: "Citizenship",
    security_clearance: "Security clearance", willing_to_relocate: "Relocation", located_in_us: "In the US", onsite_ok: "On-site work",
    age_18_or_over: "18 or older", pronouns: "Pronouns", transgender: "Transgender",
    sexual_orientation: "Sexual orientation", gender: "Gender", hispanic_latino: "Hispanic or Latino",
    race: "Race", veteran_status: "Veteran status", disability_status: "Disability status",
    expected_pay: "Pay expectation", languages: "Languages", how_heard: "How you heard",
    resume: "Resume", cover_letter: "Cover letter", cover_letter_file: "Cover letter file",
  };

  return { buildFacts, splitLocation, currentEducation, YES_NO, CHOICE_KEYS, LABELS, STATES };
});
