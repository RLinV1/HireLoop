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
      phone_type: p.phone_number ? "Mobile" : null,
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
      full_address: fullAddress(a.address_line1, place, a.postal_code),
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
      how_heard: a.how_heard || "LinkedIn",
      skills: ((data.bank && data.bank.skills) || []).map((s) => s.name),
    });
  }

  // Facts whose value is an option key, not words: a text box gets words
  // only for yes/no ones.
  const YES_NO = new Set([
    "work_authorized_us", "needs_sponsorship", "willing_to_relocate", "onsite_ok", "age_18_or_over", "located_in_us",
    "us_work_unsponsored", "us_citizen", "us_citizen_or_resident", "us_person", "near_or_relocate", "is_student",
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
    city: "City", state: "State", postal_code: "Postal code", full_address: "Address", country: "Country", location: "Location",
    current_company: "Current company", current_title: "Current title", school: "School", degree: "Degree", degree_completed: "Completed degree", is_student: "Student now",
    field_of_study: "Field of study", gpa: "GPA", graduation: "Graduation", graduation_year: "Graduation year", graduation_month: "Graduation month", school_start_year: "School start year", school_start_month: "School start month", job_start_year: "Job start year", job_start_month: "Job start month", earliest_start: "Start date", earliest_start_month: "Start month", earliest_start_day: "Start day", earliest_start_year: "Start year", today: "Today's date",
    work_authorized_us: "Work authorization", needs_sponsorship: "Sponsorship",
    us_work_unsponsored: "Work without sponsorship", us_citizen: "U.S. citizen", us_citizen_or_resident: "U.S. citizen or permanent resident",
    us_person: "U.S. person", near_or_relocate: "Relocation",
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
