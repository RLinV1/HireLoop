// Resume to filled form, end to end, for eight made-up people: each one's
// resume (backend/data/reading_set_personas, PDF and Word) is uploaded to a
// real HireLoop stack, which reads it (the model when SCOUT_* names one, else
// the rule-based parser) and fills My Profile and the experience bank; their
// Application answers are saved; then the extension, signed in as them,
// fills mock hiring-system pages (Greenhouse, Lever, Ashby, Workday, Taleo,
// iCIMS, a web-components page) and every field is checked against what the
// resume and answers really say, not against what the server saved. So a
// miss is either a reading miss ("saved" column) or a fill miss.
//
//   docker compose -f selfhost/docker-compose.yml up -d --wait api
//   CHROME_PATH=/path/to/chrome-for-testing node test/browser/personas.mjs
//
// Settings (environment): HIRELOOP_API (default http://localhost:8000),
// PERSONAS (comma-separated slugs, default all), SITES (comma-separated,
// default all), REPORT (a path to write the results as JSON), DRAFTS=1 to
// also press Draft answer on one written question per person, through the
// stack's model (test/browser/ollama.mjs runs this with a local Ollama).
// It never presses Submit, Create Account or Next on anything but these
// local pages, and the extension never does either.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servePages, testCopy, launch, fillAndReview } from "./harness.mjs";
import { Api } from "./stack.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const SET = path.resolve(here, "../../../backend/data/reading_set_personas");
const API = process.env.HIRELOOP_API || "http://localhost:8000";
const PAGE_PORT = 18930;
const PAGES = `http://127.0.0.1:${PAGE_PORT}`;
const PASSWORD = "Persona-test-password-7";

// Each person's Application answers: what no resume says (work
// authorization, EEO, address, start date, pay), varied on purpose.
const ANSWERS = {
  "01_senior_engineer": { work_authorized_us: "yes", needs_sponsorship: "no", work_authorization_status: "us_citizen", gender: "male", hispanic_latino: "no", race: "black_african_american", veteran_status: "protected_veteran", disability_status: "no", age_18_or_over: "yes", address_line1: "4100 N Lamar Blvd", postal_code: "78756", earliest_start: "2027-01-04", expected_hourly_pay: 85 },
  "02_nurse_career_change": { work_authorized_us: "yes", needs_sponsorship: "no", work_authorization_status: "permanent_resident", gender: "female", hispanic_latino: "no", race: "white", veteran_status: "not_veteran", disability_status: "declined", age_18_or_over: "yes", address_line1: "88 High St", postal_code: "43215", earliest_start: "2027-02-01", expected_hourly_pay: 55 },
  "03_international_masters": { work_authorized_us: "yes", needs_sponsorship: "yes", work_authorization_status: "f1_student", gender: "female", hispanic_latino: "no", race: "asian", veteran_status: "not_veteran", disability_status: "no", age_18_or_over: "yes", address_line1: "5000 Forbes Ave", postal_code: "15213", earliest_start: "2027-06-01", expected_hourly_pay: 45 },
  "04_phd_researcher": { work_authorized_us: "yes", needs_sponsorship: "yes", work_authorization_status: "h1b", gender: "female", hispanic_latino: "declined", race: "declined", veteran_status: "not_veteran", disability_status: "no", age_18_or_over: "yes", address_line1: "32 Vassar St", postal_code: "02139", earliest_start: "2027-07-01", expected_hourly_pay: 70 },
  "05_marketing_manager": { work_authorized_us: "yes", needs_sponsorship: "no", work_authorization_status: "us_citizen", gender: "female", hispanic_latino: "no", race: "asian", veteran_status: "not_veteran", disability_status: "no", age_18_or_over: "yes", address_line1: "210 Bedford Ave", postal_code: "11211", earliest_start: "2027-01-15", expected_hourly_pay: 60 },
  "06_mechanical_engineer": { work_authorized_us: "yes", needs_sponsorship: "no", work_authorization_status: "us_citizen", gender: "male", hispanic_latino: "yes", race: "white", veteran_status: "not_protected_veteran", disability_status: "yes", age_18_or_over: "yes", address_line1: "1 E Washington St", postal_code: "85004", earliest_start: "2027-03-01", expected_hourly_pay: 50 },
  "07_bootcamp_grad": { work_authorized_us: "yes", needs_sponsorship: "no", work_authorization_status: "us_citizen", gender: "male", hispanic_latino: "no", race: "white", veteran_status: "not_veteran", disability_status: "declined", age_18_or_over: "yes", address_line1: "1600 SW 4th Ave", postal_code: "97201", earliest_start: "2027-01-04", expected_hourly_pay: 40 },
  "08_new_grad": { work_authorized_us: "yes", needs_sponsorship: "no", work_authorization_status: "us_citizen", gender: "male", hispanic_latino: "no", race: "black_african_american", veteran_status: "not_veteran", disability_status: "no", age_18_or_over: "yes", address_line1: "2610 Cates Ave", postal_code: "27606", earliest_start: "2027-06-14", expected_hourly_pay: 38 },
};

const STATES = { AZ: "Arizona", CA: "California", CO: "Colorado", MA: "Massachusetts", NJ: "New Jersey", NY: "New York", NC: "North Carolina", OH: "Ohio", OR: "Oregon", PA: "Pennsylvania", TX: "Texas", ON: "Ontario" };

// ---------- the truth: what the resume and the answers say ----------

function truthOf(key, answers) {
  const p = key.person;
  const words = p.name.split(" ");
  const [city, state] = (p.location || "").split(",").map((s) => s.trim());
  const jobs = key.entries.filter((e) => e.section === "experience");
  const current = jobs.find((e) => e.end === "present") || null;
  const schools = key.entries.filter((e) => e.section === "education");
  const ongoing = schools.filter((e) => e.expected || e.end === "present");
  const school = (ongoing.length ? ongoing : schools).slice().sort((a, b) => String(b.end || "9999").localeCompare(String(a.end || "9999")))[0] || null;
  return {
    first_name: words[0], last_name: words.slice(1).join(" "), full_name: p.name, email: p.email, phone: p.phone,
    city, state, location: p.location, linkedin: p.linkedin, github: p.github, portfolio: p.portfolio,
    current_company: current && current.organization, current_title: current && current.title,
    school: school && school.title, degree: school && school.degree, field_of_study: school && school.field_of_study,
    gpa: school && school.gpa != null ? String(school.gpa) : null, graduation: school && school.end,
    ...answers,
  };
}

// ---------- comparing ----------

const norm = (s) => String(s == null ? "" : s).toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
const url = (s) => norm(s).replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/+$/, "");
const digits = (s) => String(s || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
function degreeKind(s) {
  const t = norm(s);
  if (!t) return "";
  if (/doctor|ph\.? ?d|doctorate/.test(t)) return "doctorate";
  if (/\bmba\b|business administration/.test(t)) return "mba";
  if (/master|\bm\.?s\.?\b|\bm\.?eng|\bma\b/.test(t)) return "masters";
  if (/bachelor|\bb\.?s\.?\b|\bb\.?a\.?\b|\bbeng\b|\bb\.?sc/.test(t)) return "bachelors";
  if (/associate/.test(t)) return "associate";
  if (/high school|ged/.test(t)) return "high school";
  return "other";
}
const YESNO = { yes: /^yes\b|^1$|^y$|^true$/i, no: /^no\b|^0$|^n$|^false$/i };
const GENDER = { male: /^male$|^m$/i, female: /^female$|^f$/i, declined: /decline|not (wish|want)|choose not|prefer not/i };
const HISPANIC = { yes: /^yes|^hispanic or latino/i, no: /^no$|not hispanic/i, declined: /decline|not (wish|want)|choose not/i };
const RACE = {
  asian: /^asian/i, white: /^white/i, black_african_american: /^black/i, declined: /decline|not (wish|want)|choose not/i,
  american_indian_alaska_native: /american indian/i, native_hawaiian_pacific_islander: /hawaiian/i, two_or_more: /two or more/i,
};
const VETERAN = {
  not_veteran: /not a (protected )?veteran|i am not a veteran|not a protected veteran/i,
  protected_veteran: /^(i am a |i identify as one or more of the classifications of )?protected veteran|identify as one or more|^i am a (protected )?veteran$/i,
  not_protected_veteran: /not a protected veteran|veteran but not|not protected/i,
  declined: /decline|not (wish|want)|choose not|self-identify/i,
};
const DISABILITY = { yes: /^yes/i, no: /^no\b/i, declined: /not (want|wish)|decline|choose not/i };

/** Whether `got` is right for `fact` given the truth `t`; [ok, want]. */
function judge(fact, got, t, opts = {}) {
  const want = fact === "how_heard" ? t[fact] || "LinkedIn" : t[fact];
  const blank = norm(got) === "" || /^(select( one)?|select\.\.\.|choose one|\(select\)|month|year)$/i.test(norm(got));
  if (want == null || want === "") return [blank, "(blank)"];
  if (blank) return [false, want];
  switch (fact) {
    case "phone": return [digits(got).endsWith(digits(want).slice(-10)), want];
    case "linkedin": case "github": case "portfolio": return [url(got) === url(want), want];
    case "state": return [norm(got) === norm(want) || norm(got) === norm(STATES[want]), `${want}/${STATES[want]}`];
    case "location": return [norm(got).startsWith(norm(t.city)) && (norm(got).includes(norm(t.state)) || norm(got).includes(norm(STATES[t.state]))), want];
    case "degree": return [degreeKind(got) === degreeKind(want), `${want} (${degreeKind(want)})`];
    case "gpa": return [Math.abs(Number(got) - Number(want)) < 0.005, want];
    case "work_authorized_us": case "needs_sponsorship": case "age_18_or_over": return [YESNO[want].test(norm(got)), want];
    case "gender": return [GENDER[want].test(norm(got)), want];
    case "hispanic_latino": return [HISPANIC[want].test(norm(got)), want];
    case "race": {
      // A combined race/ethnicity question: Hispanic first (EEO-1)
      if (opts.combined && t.hispanic_latino === "yes") return [/^hispanic or latino/i.test(norm(got)), "Hispanic or Latino"];
      return [RACE[want].test(norm(got)), want];
    }
    case "veteran_status": return [VETERAN[want].test(norm(got)), want];
    case "disability_status": return [DISABILITY[want].test(norm(got)), want];
    case "earliest_start": {
      const [y, m, d] = want.split("-");
      return [[want, `${m}/${d}/${y}`].includes(norm(got)), want];
    }
    case "expected_hourly_pay": return [Number(got) === Number(want), want];
    case "graduation_month": return [norm(got).startsWith(norm(new Date(`${want}-01T00:00:00Z`).toLocaleString("en-US", { month: "long", timeZone: "UTC" })).slice(0, 3)), want];
    default: return [norm(got) === norm(want), want];
  }
}

// ---------- reading a page ----------

const read = {
  value: (frame, sel) => frame.$eval(sel, (el) => el.value),
  text: (frame, sel) => frame.$eval(sel, (el) => el.textContent.trim()),
  select: (frame, sel) => frame.$eval(sel, (el) => (el.selectedIndex > 0 ? el.options[el.selectedIndex].text : "")),
  radio: (frame, name) => frame.evaluate((n) => {
    const r = document.querySelector(`input[type=radio][name="${n}"]:checked`);
    if (!r) return "";
    const l = r.labels && r.labels[0];
    return (l ? l.textContent : r.value).trim();
  }, name),
  file: (frame, sel) => frame.$eval(sel, (el) => (el.files && el.files[0] ? el.files[0].name : "")),
  checked: (frame, sel) => frame.$eval(sel, (el) => (el.checked ? "checked" : "")),
  react: (frame, key) => frame.evaluate((k) => (JSON.parse(document.getElementById("state").textContent)[k] || ""), key),
  app: (frame, key) => frame.evaluate((k) => (window.__app[k] == null ? "" : String(window.__app[k])), key),
  shadow: (frame, name) => frame.evaluate((n) => document.querySelector(`hl-field[name="${n}"]`).shadowRoot.querySelector("input").value, name),
};

// Each site: the page, how to reach its form, and its checks
// [fact, reader, target, options]. "file" checks the resume's name; "none"
// checks a field that must stay empty (another person, a question no saved
// fact answers, a certify box); "terms" a terms box, which is ticked.
const SITES = {
  "greenhouse-like": { page: "greenhouse-like.html", checks: [
    ["first_name", "value", "#first_name"], ["last_name", "value", "#last_name"], ["email", "value", "#email"], ["phone", "value", "#phone"],
    ["location", "value", "#job_application_location"], ["linkedin", "value", "#q_linkedin"], ["portfolio", "value", "#q_website"],
    ["work_authorized_us", "select", "#q_auth"], ["needs_sponsorship", "select", "#q_sponsor"],
    ["gender", "select", "#gender"], ["hispanic_latino", "select", "#hispanic_ethnicity"], ["race", "select", "#race", { combined: true }],
    ["veteran_status", "select", "#veteran_status"], ["disability_status", "select", "#disability_status"],
    ["file", "file", "#resume"], ["none", "value", "#q_ref"], ["none", "value", "#q_why"], ["terms", "checked", "#consent"],
  ] },
  "lever-like": { page: "lever-like.html", checks: [
    ["full_name", "value", "input[name=name]"], ["email", "value", "input[name=email]"], ["phone", "value", "input[name=phone]"],
    ["location", "value", "#location-input"], ["current_company", "value", "input[name=org]"],
    ["linkedin", "value", "input[name='urls[LinkedIn]']"], ["github", "value", "input[name='urls[GitHub]']"], ["portfolio", "value", "input[name='urls[Portfolio]']"],
    ["file", "file", "#resume-upload-input"], ["gender", "select", "select[name='eeo[gender]']"], ["race", "select", "select[name='eeo[race]']", { combined: true }],
    ["veteran_status", "select", "select[name='eeo[veteran]']"],
  ] },
  "ashby-like": { page: "ashby-like.html", checks: [
    ["full_name", "value", "#_systemfield_name"], ["email", "value", "#_systemfield_email"], ["linkedin", "value", "#q1"], ["file", "file", "#_systemfield_resume"],
  ] },
  "greenhouse-react": { page: "ats-greenhouse.html", wait: "#state", checks: [
    ["first_name", "react", "first_name"], ["last_name", "react", "last_name"], ["email", "react", "email"], ["phone", "react", "phone"],
    ["location", "react", "candidate-location"], ["file", "react", "resume"],
    ["school", "react", "school--0"], ["degree", "react", "degree--0"], ["field_of_study", "react", "discipline--0", { option: true }],
    ["linkedin", "react", "q_linkedin"], ["github", "react", "q_github"],
    ["work_authorized_us", "react", "q_auth"], ["needs_sponsorship", "react", "q_sponsor"],
    ["gender", "react", "gender"], ["hispanic_latino", "react", "hispanic_ethnicity"], ["race", "react", "race"],
    ["veteran_status", "react", "veteran_status"], ["disability_status", "react", "disability_status"], ["none", "react", "q_why"],
  ] },
  taleo: { page: "ats-taleo.html", checks: [
    ["first_name", "value", "[id$='-FirstName']"], ["last_name", "value", "[id$='-LastName']"], ["email", "value", "[id$='-EmailAddress']"],
    ["phone", "value", "[id$='-MobilePhone']"], ["address_line1", "value", "[id$='-ds-Address']"], ["city", "value", "[id$='-City']"],
    ["state", "select", "[id$='-ResidenceLocation-1']"], ["postal_code", "value", "[id$='-ZipCode']"],
    ["earliest_start", "value", "[id$='-qstn-1-Answer']"], ["work_authorized_us", "radio", "qstn-2"], ["needs_sponsorship", "radio", "qstn-3"], ["none", "radio", "qstn-4"],
    ["current_company", "value", "[id$='-we-0-Employer']"], ["current_title", "value", "[id$='-we-0-JobFunction']"],
    ["school", "value", "[id$='-ed-0-Institution']"], ["field_of_study", "value", "[id$='-ed-0-Program']"], ["degree", "select", "[id$='-ed-0-EducationLevel']"], ["gpa", "value", "[id$='-ed-0-GPA']"],
    ["file", "file", "[id$='-attachments-resume']"], ["gender", "select", "#et-ef-content-ftf-gp-eeo-Gender"], ["hispanic_latino", "select", "#et-ef-content-ftf-gp-eeo-Ethnicity"],
    ["race", "select", "#et-ef-content-ftf-gp-eeo-Race"], ["veteran_status", "select", "#et-ef-content-ftf-gp-eeo-Veteran"], ["disability_status", "radio", "eeo-dis"],
    ["none", "checked", "#et-ef-content-ftf-gp-esign"],
  ] },
  icims: { page: "ats-icims.html", frame: "ats-icims-frame.html", checks: [
    ["first_name", "value", "[id='PersonProfileFields.FirstName']"], ["last_name", "value", "[id='PersonProfileFields.LastName']"], ["email", "value", "[id='PersonProfileFields.Email']"],
    ["phone", "value", "[id='PersonProfileFields.PhoneNumber']"], ["address_line1", "value", "[id='PersonProfileFields.AddressStreet1']"], ["city", "value", "[id='PersonProfileFields.AddressCity']"],
    ["state", "select", "[id='PersonProfileFields.AddressState']"], ["postal_code", "value", "[id='PersonProfileFields.AddressZip']"], ["linkedin", "value", "[id='PersonProfileFields.LinkedIn']"],
    ["degree", "select", "[id='PersonProfileFields.EducationLevel']"], ["school", "value", "[id='PersonProfileFields.School']"], ["field_of_study", "value", "[id='PersonProfileFields.Major']"],
    ["file", "file", "[id='PersonProfileFields.Resume']"], ["work_authorized_us", "radio", "q-auth"], ["needs_sponsorship", "radio", "q-sp"], ["none", "value", "#q-license"],
    ["gender", "radio", "eeo-g"], ["race", "select", "#eeo-race", { combined: true }], ["veteran_status", "select", "#eeo-vet"],
  ] },
  "custom-components": { page: "ats-custom.html", checks: [
    ["first_name", "shadow", "firstName"], ["last_name", "shadow", "lastName"], ["email", "shadow", "email"], ["email", "app", "email"],
    ["phone", "app", "phone"], ["city", "app", "city"], ["state", "app", "state"], ["earliest_start", "value", "#start"],
    ["expected_hourly_pay", "value", "#pay"], ["degree", "select", "#degree"], ["school", "value", "#school"], ["field_of_study", "value", "#major"],
    ["linkedin", "value", "#li"], ["github", "value", "#gh"], ["portfolio", "value", "#site"], ["file", "file", "#cv"],
    ["work_authorized_us", "radio", "auth"], ["needs_sponsorship", "radio", "spons"], ["none", "text", "#cover"], ["none", "value", "#why"], ["terms", "checked", "#terms"],
  ] },
  workday: { page: "workday-multistep.html", steps: [
    [["first_name", "value", "#legalNameSection_firstName"], ["last_name", "value", "#legalNameSection_lastName"], ["address_line1", "value", "#addressSection_addressLine1"],
      ["city", "value", "#addressSection_city"], ["state", "text", "#addressSection_countryRegion"], ["postal_code", "value", "#addressSection_postalCode"],
      ["email", "value", "#email"], ["phone", "value", "#phone-number"], ["how_heard", "value", "#source"]],
    [["current_title", "value", "#jobTitle"], ["current_company", "value", "#companyName"], ["school", "value", "#schoolName"], ["degree", "text", "#degree"],
      ["field_of_study", "value", "#fieldOfStudy"], ["gpa", "value", "#gradeAverage"], ["linkedin", "value", "#linkedinQuestion"], ["file", "file", "#file-upload-input-ref"]],
    [["work_authorized_us", "text", "#q-auth"], ["needs_sponsorship", "text", "#q-sponsor"], ["age_18_or_over", "text", "#q-age"], ["none", "value", "#q-salary"]],
    [["race", "text", "#ethnicityDropdown", { combined: true }], ["gender", "text", "#gender"], ["veteran_status", "text", "#veteranStatus"], ["terms", "checked", "#agreementCheckbox"]],
  ] },
};

// ---------- run ----------

const only = (name, list) => (process.env[name] ? process.env[name].split(",").map((s) => s.trim()) : list);
const keys = fs.readdirSync(SET).filter((f) => f.endsWith(".json")).sort().map((f) => JSON.parse(fs.readFileSync(path.join(SET, f), "utf8")));
const personas = keys.filter((k) => only("PERSONAS", keys.map((x) => x.file.replace(/\.\w+$/, ""))).includes(k.file.replace(/\.\w+$/, "")));
const siteNames = only("SITES", Object.keys(SITES));

const pages = await servePages({ port: PAGE_PORT });
const { work, copy } = testCopy(["http://localhost/*", "http://127.0.0.1/*"], { openPanel: true });
const { context, worker, extensionId } = await launch(copy, work, { args: ["--no-proxy-server"], autoDraft: true });
const popup = await context.newPage();
await popup.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
await popup.waitForSelector("#connect:not([hidden])", { timeout: 10000 });
await popup.click("#server-settings");
await popup.fill("#api-url", API);
await popup.click("#connect-form button[type=submit]");
await popup.waitForSelector("#sign-in:not([hidden])", { timeout: 15000 });

async function tabOf(page) {
  return worker.evaluate(async (u) => (await chrome.tabs.query({ url: u }))[0].id, page.url());
}
async function fill(page, frame) {
  await page.bringToFront();
  await fillAndReview(worker, popup, await tabOf(page), frame !== page);
  await page.waitForTimeout(400);
}
let opened = 0;

/** Signs up, saves answers, uploads the resume; answers the saved data and what the reading got. */
async function seed(key) {
  const slug = key.file.replace(/\.\w+$/, "");
  const api = new Api(API);
  const [first, ...rest] = key.person.name.split(" ");
  const person = { first, middle: null, last: rest.join(" "), email: `${slug.replace(/_/g, ".")}.${Date.now()}@example.com`, password: PASSWORD };
  const created = await api.signUp(person);
  await api.signIn(person.email, person.password);
  const id = created.data.id;
  await api.call(`/applicants/${id}/autofill-answers`, { method: "PATCH", body: ANSWERS[slug] });
  const bytes = fs.readFileSync(path.join(SET, key.file));
  const type = key.file.endsWith(".pdf") ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  const form = new FormData();
  form.append("file", new Blob([bytes], { type }), key.file);
  const started = Date.now();
  const uploaded = await api.call(`/applicants/${id}/resumes`, { method: "POST", form });
  const seconds = (Date.now() - started) / 1000;
  const me = (await api.call("/autofill/me")).data;
  return { slug, person, id, me, uploaded: uploaded.data, seconds };
}

/** What the upload saved, against the resume: the facts a form asks for. */
function savedScore(me, t) {
  const p = me.profile;
  const entries = me.bank.entries;
  const current = entries.find((e) => e.section === "experience" && e.end_kind === "present");
  const schools = entries.filter((e) => e.section === "education");
  const ongoing = schools.filter((e) => e.end_kind === "expected" || e.end_kind === "present");
  const school = (ongoing.length ? ongoing : schools).slice().sort((a, b) => String(b.end_month || "9999").localeCompare(String(a.end_month || "9999")))[0];
  const got = {
    email: p.contact_email || p.email, phone: p.phone_number, location: p.location, linkedin: p.linkedin_url, github: p.github_url,
    portfolio: p.portfolio_url || p.other_url, current_company: current && current.organization, current_title: current && current.title,
    school: school && (school.organization || school.title), degree: school && school.degree, field_of_study: school && school.field_of_study,
    gpa: school && school.gpa != null ? String(school.gpa) : null,
  };
  return Object.entries(got).map(([fact, value]) => {
    const [ok, want] = judge(fact, value, t);
    return { fact, ok, got: value ?? "", want };
  });
}

async function runChecks(frame, checks, t) {
  const out = [];
  for (const [fact, how, target, opts = {}] of checks) {
    let got;
    try {
      got = await read[how](frame, target);
    } catch (e) {
      got = `<${e.message.split("\n")[0]}>`;
    }
    let ok, want;
    if (fact === "none") [ok, want] = [norm(got) === "", "(left alone)"];
    else if (fact === "terms") [ok, want] = [got === "checked", "(ticked)"];
    else if (fact === "file") [ok, want] = [got === t.file, t.file];
    else if (opts.option && t[fact] && !/^(Chemistry|Communications|Computer Science|Data Science|Electrical Engineering|Engineering|Health Informatics|Mechanical Engineering|Nursing)$/.test(t[fact])) {
      // the resume's field is not among the options: blank is right
      [ok, want] = [norm(got) === "", "(no such option: blank)"];
    } else {
      [ok, want] = judge(fact, got, t, opts);
      if (!ok && how === "select" && norm(got) === "") {
        // no option says what the applicant saved: blank is right there
        const options = await frame.$eval(target, (el) => Array.from(el.options).slice(1).map((o) => o.text));
        if (!options.some((o) => judge(fact, o, t, opts)[0])) [ok, want] = [true, "(no such option: blank)"];
      }
    }
    out.push({ fact, target, ok, got, want });
  }
  return out;
}

/** Answers what the applicant answers by hand on a Workday step, then Next. */
async function workdayNext(page) {
  const step = await page.evaluate(() => window.__workday.step);
  await page.evaluate(() => {
    const v = window.__workday.values;
    document.querySelectorAll("#step input, #step textarea, #step button[aria-haspopup]").forEach((el) => {
      if (el.type === "radio") { if (!document.querySelector(`input[name="${el.name}"]:checked`)) { el.checked = true; v[el.name] = el.value; } return; }
      if (el.type === "checkbox") { if (/agree|consent|read/i.test(el.labels[0]?.textContent || "")) { el.checked = true; v[el.id] = true; } return; }
      if (el.type === "file") { if (!v[el.id]) v[el.id] = "resume"; return; }
      if (el.tagName === "BUTTON") { if (!v[el.id]) { v[el.id] = "answered"; el.textContent = "answered"; } return; }
      if (!el.value) el.value = el.getAttribute("aria-label") === "Year" ? "2020" : el.getAttribute("aria-label") === "Month" ? "01" : el.getAttribute("aria-label") === "Day" ? "01" : "answered";
      v[el.id] = el.value;
      const group = el.id.replace(/-(Month|Day|Year)$/, "");
      if (group !== el.id) v[group] = "set";
    });
  });
  await page.click("#next");
  await page.waitForFunction((s) => window.__workday.step === s + 1, step, { timeout: 5000 });
}

/** Who read the upload: the model or the parser (the upload's answer says). */
function readBy(seeded) {
  const u = seeded.uploaded || {};
  return (u.bank && u.bank.read_by) || "unknown";
}

/**
 * Presses the page's Autofill with HireLoop AI button in Greenhouse's "Why do
 * you want to work at Initech?" box and waits for the model. A good draft is there, names something
 * the resume says (a company, a school or a title), and holds none of the
 * person's contact details: the model never saw them.
 */
async function draftOne(key, seeded) {
  const page = await context.newPage();
  await page.goto(`${PAGES}/greenhouse-like.html?tab=${++opened}`);
  await fill(page, page);
  const started = Date.now();
  await page.locator("#q_why").scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  const box = await page.locator("#q_why").boundingBox();
  await page.mouse.click(box.x + box.width - 20, box.y + (box.height < 40 ? box.height / 2 : 19));
  let text = "";
  let error = "";
  try {
    await page.waitForFunction(() => document.getElementById("q_why").value.length > 0, null, { timeout: Number(process.env.DRAFT_TIMEOUT_MS || 300000) });
    text = await page.locator("#q_why").inputValue();
  } catch (e) {
    error = "no draft came into the box";
  }
  const seconds = (Date.now() - started) / 1000;
  await page.close();
  const facts = key.entries.flatMap((e) => [e.title, e.organization]).filter(Boolean);
  const grounded = facts.some((f) => norm(text).includes(norm(f)));
  const p = key.person;
  const leaked = [p.email, p.phone, p.name.split(" ").at(-1)].filter((v) => v && norm(text).includes(norm(v)));
  const words = text.split(/\s+/).filter(Boolean).length;
  const ok = Boolean(text) && grounded && !leaked.length;
  console.log(`  ${ok ? "ok    " : "not ok"} draft              ${words} words in ${seconds.toFixed(0)} s${grounded ? "" : ", names nothing from the resume"}${leaked.length ? `, holds ${leaked.join(", ")}` : ""}${error ? `: ${error}` : ""}`);
  if (text) console.log(`         "${text.replace(/\s+/g, " ").slice(0, 400)}"`);
  return { ok, seconds, words, grounded, leaked, text, error };
}

const report = { api: API, personas: [] };
for (const key of personas) {
  const seeded = await seed(key);
  const t = { ...truthOf(key, ANSWERS[seeded.slug]), file: key.file };
  const saved = savedScore(seeded.me, t);
  console.log(`\n# ${key.person.name} (${seeded.slug}, ${key.file}): read by ${readBy(seeded)} in ${seeded.seconds.toFixed(1)} s; saved ${saved.filter((s) => s.ok).length}/${saved.length}`);
  for (const s of saved.filter((x) => !x.ok)) console.log(`  saved miss: ${s.fact}: ${JSON.stringify(s.got)}, not ${JSON.stringify(s.want)}`);

  await popup.fill("#email", seeded.person.email);
  await popup.fill("#password", PASSWORD);
  await popup.click("#sign-in-form button[type=submit]");
  await popup.waitForSelector("#ready:not([hidden])", { timeout: 15000 });

  const sites = {};
  for (const name of siteNames) {
    const site = SITES[name];
    const page = await context.newPage();
    page.on("pageerror", (e) => console.log(`  [pageerror ${name}] ${e.message}`));
    await page.goto(`${PAGES}/${site.page}?tab=${++opened}`);
    if (site.wait) await page.waitForSelector(site.wait);
    let results = [];
    try {
      if (site.steps) {
        for (let i = 0; i < site.steps.length; i++) {
          await fill(page, page);
          results = results.concat(await runChecks(page, site.steps[i], t));
          if (i + 1 < site.steps.length) await workdayNext(page);
        }
        assert.equal(await page.evaluate(() => window.__workday.submitted), false);
      } else {
        let frame = page;
        if (site.frame) {
          await page.waitForSelector("iframe");
          frame = page.frames().find((f) => f.url().includes(site.frame));
          await frame.waitForSelector("form");
        }
        await fill(page, frame);
        results = await runChecks(frame, site.checks, t);
      }
    } catch (e) {
      results.push({ fact: "run", target: name, ok: false, got: e.message.split("\n")[0], want: "no error" });
    }
    await page.close();
    const right = results.filter((r) => r.ok).length;
    sites[name] = { right, total: results.length, misses: results.filter((r) => !r.ok) };
    console.log(`  ${right === results.length ? "ok    " : "not ok"} ${name.padEnd(18)} ${right}/${results.length}`);
    for (const m of results.filter((r) => !r.ok)) console.log(`         ${m.fact} (${m.target}): ${JSON.stringify(m.got)}, want ${JSON.stringify(m.want)}`);
  }
  let draft = null;
  if (process.env.DRAFTS === "1") draft = await draftOne(key, seeded);
  report.personas.push({ slug: seeded.slug, file: key.file, seconds: seeded.seconds, read_by: readBy(seeded), saved, sites, draft });

  if ((await popup.textContent("#settings")).trim() === "Settings") await popup.click("#settings");

  await popup.click("#sign-out");
  await popup.waitForSelector("#sign-in:not([hidden])", { timeout: 15000 });
}

assert.deepEqual(pages.posts, [], "no form was sent to a job site");
const total = (f) => report.personas.reduce((n, p) => n + f(p), 0);
const fillRight = total((p) => Object.values(p.sites).reduce((n, s) => n + s.right, 0));
const fillAll = total((p) => Object.values(p.sites).reduce((n, s) => n + s.total, 0));
const savedRight = total((p) => p.saved.filter((s) => s.ok).length);
const savedAll = total((p) => p.saved.length);
console.log(`\nSaved from the resume: ${savedRight}/${savedAll}; fields filled right: ${fillRight}/${fillAll} (${((100 * fillRight) / fillAll).toFixed(1)}%)`);
console.log(`\n${"site".padEnd(20)}` + report.personas.map((p) => p.slug.slice(0, 2).padStart(7)).join(""));
for (const name of siteNames) {
  console.log(name.padEnd(20) + report.personas.map((p) => `${p.sites[name].right}/${p.sites[name].total}`.padStart(7)).join(""));
}
if (process.env.REPORT) fs.writeFileSync(process.env.REPORT, JSON.stringify(report, null, 1));
await context.close();
pages.close();
fs.rmSync(work, { recursive: true, force: true });
process.exit(0);
