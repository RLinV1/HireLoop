"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { load } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { match } = require("../src/content/matcher.js");
const { display } = require("../src/content/text.js");

/** label -> matched key, for every field the page shows. */
function keysOf(fixture, opts) {
  const dom = load(fixture, opts);
  const out = {};
  for (const d of scan(dom.window.document)) {
    const name = display(d.label || d.placeholder || d.name || d.automation || d.kind);
    out[name] = match(d).key;
  }
  return out;
}

test("greenhouse-like form: every field maps to the right fact", () => {
  const keys = keysOf("greenhouse-like.html");
  assert.equal(keys["First Name"], "first_name");
  assert.equal(keys["Last Name"], "last_name");
  assert.equal(keys["Preferred First Name"], "preferred_name");
  assert.equal(keys["Email"], "email");
  assert.equal(keys["Phone"], "phone");
  assert.equal(keys["Location (City)"], "location");
  assert.equal(keys["Resume/CV"], "resume");
  assert.equal(keys["Cover Letter"], "cover_letter_file");
  assert.equal(keys["LinkedIn Profile"], "linkedin_url");
  assert.equal(keys["Website"], "portfolio_url");
  assert.equal(keys["Are you legally authorized to work in the United States?"], "work_authorized_us");
  assert.equal(keys["Will you now or in the future require sponsorship for employment visa status (e.g. H-1B visa status)?"], "needs_sponsorship");
  assert.equal(keys["Why do you want to work at Initech?"], "question");
  assert.equal(keys["How did you hear about this job?"], "how_heard");
  assert.equal(keys["Referrer's email"], null, "someone else's email is never the applicant's");
  assert.equal(keys["Gender"], "gender");
  assert.equal(keys["Are you Hispanic/Latino?"], "hispanic_latino");
  assert.equal(keys["Race"], "race");
  assert.equal(keys["Veteran Status"], "veteran_status");
  assert.equal(keys["Disability Status"], "disability_status");
  assert.equal(keys["I agree to the privacy policy"], "consent");
  assert.equal(Object.values(keys).filter((k) => k === "never").length, 1, "the captcha field is never touched");
});

test("lever-like form: text labels beside inputs, radios, EEO selects", () => {
  const keys = keysOf("lever-like.html");
  assert.equal(keys["Resume/CV"], "resume");
  assert.equal(keys["Full name"], "full_name");
  assert.equal(keys["Email"], "email");
  assert.equal(keys["Phone"], "phone");
  assert.equal(keys["Current location"], "location");
  assert.equal(keys["Current company"], "current_company");
  assert.equal(keys["LinkedIn URL"], "linkedin_url");
  assert.equal(keys["GitHub URL"], "github_url");
  assert.equal(keys["Twitter URL"], "x_url");
  assert.equal(keys["Portfolio URL"], "portfolio_url");
  assert.equal(keys["What's a project you are proud of, and why?"], "question");
  assert.equal(keys["Will you require visa sponsorship to work in the US?"], "needs_sponsorship");
  assert.equal(keys["Are you willing to relocate?"], "willing_to_relocate");
  assert.equal(keys["Gender"], "gender");
  assert.equal(keys["Race"], "race");
  assert.equal(keys["Veteran status"], "veteran_status");
});

test("ashby-like form: system names, a button yes/no and a combobox", () => {
  const dom = load("ashby-like.html");
  const fields = scan(dom.window.document);
  const byKind = Object.fromEntries(fields.map((d) => [d.kind + ":" + display(d.label), match(d).key]));
  assert.equal(byKind["text:Name"], "full_name");
  assert.equal(byKind["email:Email"], "email");
  assert.equal(byKind["file:Resume"], "resume");
  assert.equal(byKind["combobox:Location"], "location");
  assert.equal(byKind["text:LinkedIn Profile"], "linkedin_url");
  assert.equal(byKind["buttons:Are you 18 years of age or older?"], "age_18_or_over");
  assert.equal(byKind["textarea:Anything else you would like us to know?"], "question");
});

test("workday-like step: automation ids, listbox buttons and a fieldset radio", () => {
  const keys = keysOf("workday-like.html");
  assert.equal(keys["Have you previously worked for Initech?"], null);
  assert.equal(keys["Country United States of America"], "country");
  assert.equal(keys["Given Name(s)"], "first_name");
  assert.equal(keys["Family Name"], "last_name");
  assert.equal(keys["Address Line 1"], "address_line1");
  assert.equal(keys["City"], "city");
  assert.equal(keys["State"], "state");
  assert.equal(keys["Postal Code"], "postal_code");
  assert.equal(keys["Phone Device Type"], "phone_type");
  assert.equal(keys["Phone Number"], "phone");
  assert.equal(keys["Email Address"], "email");
  assert.equal(keys["file-upload-input-ref"], "resume");
});

test("smartrecruiters-like form: fields inside open shadow roots", () => {
  const keys = keysOf("smartrecruiters-like.html");
  assert.deepEqual(keys, {
    "First name": "first_name",
    "Last name": "last_name",
    Email: "email",
    "Confirm your email": "email",
    City: "city",
    LinkedIn: "linkedin_url",
  });
});

test("generic form: autocomplete, placeholders, aria-labelledby, groups", () => {
  const keys = keysOf("generic.html");
  assert.equal(keys["First name"], "first_name");
  assert.equal(keys["Last name"], "last_name");
  assert.equal(keys["Email address"], "email");
  assert.equal(keys["Mobile number"], "phone");
  assert.equal(keys["Street address"], "address_line1");
  assert.equal(keys["ZIP code"], "postal_code");
  assert.equal(keys["State"], "state");
  assert.equal(keys["University"], "school");
  assert.equal(keys["Degree"], "degree");
  assert.equal(keys["Major"], "field_of_study");
  assert.equal(keys["Graduation date"], "graduation");
  assert.equal(keys["Earliest start date"], "earliest_start");
  assert.equal(keys["GPA"], "gpa");
  assert.equal(keys["Desired salary (per year)"], "expected_pay");
  assert.equal(keys["Are you at least 18 years old?"], "age_18_or_over");
  assert.equal(keys["Do you have a disability?"], "disability_status");
  assert.equal(keys["Pronouns"], "pronouns");
  assert.equal(keys["Emergency contact name"], null);
  assert.equal(keys["Emergency contact phone"], null);
  assert.equal(keys["Describe a time you solved a hard technical problem."], "question");
  assert.equal(keys["Create a password"], "never");
  assert.equal(keys["Search jobs"], undefined, "search boxes are not scanned");
});

test("descriptor rules: autocomplete wins, other people and consents are left alone", () => {
  const d = (over) => ({ kind: "text", label: "", aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "", ...over });
  assert.equal(match(d({ label: "Name", autocomplete: "family-name" })).key, "last_name");
  assert.equal(match(d({ label: "Company name" })).key, "current_company");
  assert.equal(match(d({ label: "School name" })).key, "school");
  assert.equal(match(d({ label: "Name" })).key, "full_name");
  assert.equal(match(d({ label: "Reference name" })).key, null);
  assert.equal(match(d({ label: "Hiring manager's email" })).key, null);
  assert.equal(match(d({ kind: "checkbox", label: "Email me about future openings" })).key, null);
  assert.equal(match(d({ kind: "checkbox", label: "I certify that the information above is true" })).key, "consent");
  assert.equal(match(d({ kind: "password", label: "Password" })).key, "never");
  assert.equal(match(d({ label: "Verification code" })).key, "never");
  assert.equal(match(d({ name: "firstName" })).key, "first_name");
  assert.equal(match(d({ kind: "textarea", label: "Cover letter" })).key, "cover_letter");
  assert.equal(match(d({ label: "Are you authorized to work in Canada?", kind: "select" })).key, null);
  assert.equal(match(d({ label: "What is your notice period at your current employer?" })).key, "question");
  assert.equal(match(d({ kind: "file", label: "Transcript" })).key, null);
  assert.equal(match(d({ kind: "file", label: "Attach" })).key, "resume");
});

test("someone else's details are never the applicant's, however the label words it", () => {
  const d = (label, kind = "text") => ({ kind, label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "" });
  for (const label of [
    "Name of the employee who referred you",
    "Who referred you to this role?",
    "Referred by (name)",
    "Name of your reference",
    "Employee name (if referred)",
    "Emergency contact name",
    "Your manager's name",
    "Name of person who told you about this job",
  ]) {
    assert.equal(match(d(label)).key, null, label);
  }
  assert.equal(match(d("Full name")).key, "full_name");
  assert.equal(match(d("Name")).key, "full_name");
  assert.equal(match(d("Legal name")).key, "full_name");
});

test("one part of a date (month, day or year boxes) is never filled from the field's id", () => {
  const d = (label, extra = {}) => ({ kind: "text", label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "", ...extra });
  // Workday's work history "From" date: its id says startDate, its label only "Month".
  assert.equal(match(d("Month", { id: "workExperience-1--startDate-dateSectionMonth-input", automation: "dateSectionMonth-input", placeholder: "MM" })).key, null);
  assert.equal(match(d("Year", { id: "startDate-Year", placeholder: "YYYY" })).key, null);
  assert.equal(match(d("Day", { id: "graduationDate-Day", placeholder: "DD" })).key, null);
  assert.equal(match(d("Earliest start date", { placeholder: "MM/DD/YYYY" })).key, "earliest_start");
});

test("taleo-style table form: labels in the cell to the left, entitled to work, Program, Job Function", () => {
  const keys = keysOf("ats-taleo.html");
  assert.equal(keys["First Name"], "first_name");
  assert.equal(keys["State/Province"], "state");
  assert.equal(keys["Are you legally entitled to work in the United States?"], "work_authorized_us");
  assert.equal(keys["Job Function"], "current_title");
  assert.equal(keys["Program"], "field_of_study");
  assert.equal(keys["Have you ever been employed by Globex or any of its subsidiaries?"], null);
});

test("a request to list things is no state or other fact", () => {
  const keys = keysOf("ats-icims-frame.html");
  assert.notEqual(keys["Please list your active nursing license number(s) and state(s)."], "state");
  assert.equal(keys["State"], "state");
});

test("a bot trap is never filled (Workday's 'for robots only' website box, live 2026-12-11)", () => {
  const { match } = require("../src/content/matcher.js");
  const base = { kind: "text", aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "" };
  assert.equal(match({ ...base, label: "Enter website. This input is for robots only, do not enter if you're human." }).key, "never");
  assert.equal(match({ ...base, label: "Website", automation: "beecatcher" }).key, "never");
  assert.equal(match({ ...base, label: "Leave this field blank" }).key, "never");
  assert.equal(match({ ...base, label: "Website" }).key, "portfolio_url");
});

test("a text box whose id names a self-identification form is not that question", () => {
  const { match } = require("../src/content/matcher.js");
  const d = { kind: "text", label: "Employee ID (if applicable)", aria: "", name: "", id: "selfIdentifiedDisabilityData--employeeId", placeholder: "", autocomplete: "", automation: "employeeId" };
  assert.notEqual(match(d).key, "disability_status");
  assert.equal(match({ ...d, kind: "listbox", label: "Disability Status" }).key, "disability_status");
});

test("a graduation date that mentions the degree asks for the date, not the degree (Ashby, Quora 2026-12-11)", () => {
  const d = (label, extra = {}) => ({ kind: "text", label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "", ...extra });
  // Before the fix this matched "degree" and got "B.S." typed into a date picker.
  assert.equal(match(d("Graduation Date or Anticipated Graduation Date For most recent or in progress degree.")).key, "graduation");
  assert.equal(match(d("Expected completion date of your degree")).key, "graduation");
  assert.equal(match(d("Highest degree earned", { kind: "select" })).key, "degree_completed");
});

test("a hiring system's own 'Autofill from resume' upload is left alone (Ashby)", () => {
  const d = (label) => ({ kind: "file", label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "" });
  assert.equal(match(d("Autofill from resume Upload your resume here to autofill key application fields.")).key, null);
  assert.equal(match(d("Resume")).key, "resume");
});

test("Workday's Autofill with Resume step gets the resume; another step's lone upload is left alone", () => {
  const { JSDOM } = require("jsdom");
  const step = (title) => scan(new JSDOM(`<!doctype html><body>
    <li data-automation-id="progressBarActiveStep"><span>current step 1 of 7</span><label>${title}</label></li>
    <div data-automation-id="pageHeader">${title}</div><p>By uploading your file here, we will automatically parse your information.</p>
    <div><div>Upload either DOC, DOCX, HTML, PDF, or TXT file types (5MB max)</div>
      <div data-automation-id="file-upload-drop-zone"><div><div>Drop file here</div><div>or</div><div><button type="button">Select file</button><input type="file" data-automation-id="file-upload-input-ref"></div></div></div></div>
  </body>`).window.document).find((d) => d.kind === "file");
  assert.equal(match(step("Autofill with Resume")).key, "resume");
  assert.equal(match(step("Upload Transcript")).key, null);
});

test("Ashby's unlabelled 'Autofill from resume' upload is skipped; its Resume field still gets the file", () => {
  const keys = keysOf("ashby-autofill.html");
  const dom = load("ashby-autofill.html");
  const files = scan(dom.window.document).filter((d) => d.kind === "file");
  assert.equal(files.length, 2);
  assert.equal(match(files[0]).key, null);
  assert.equal(match(files[1]).key, "resume");
  assert.ok(keys);
});

test("an education end date split in month and year is the graduation; a job's is left (Greenhouse, 2026-12-12)", () => {
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(`<!doctype html><body><form>
    <fieldset><legend>Employment</legend>
      <label for="em">End date month</label><select id="em"><option>May</option></select>
      <label for="ey">End date year</label><select id="ey"><option>2027</option></select>
    </fieldset>
    <div class="education"><hr><p>Education</p>
      <div><label for="m">End date month*</label><select id="m"><option>May</option></select></div>
      <div><label for="y">End date year*</label><select id="y"><option>2027</option></select></div>
      <div><label for="t">End date month</label><input id="t" type="text"></div>
      <div><label for="n">End date year*</label><input id="n" type="number"></div>
    </div>
  </form></body>`).window.document;
  const key = (id) => match(scan(doc).find((d) => d.el.id === id)).key;
  assert.equal(key("m"), "graduation_month");
  assert.equal(key("y"), "graduation_year");
  assert.equal(key("n"), "graduation_year", "live Greenhouse asks the year in a number box");
  assert.equal(key("em"), null, "a past job's end date is not the graduation");
  assert.equal(key("ey"), null);
  assert.equal(key("t"), null, "a typed month box would get a whole date: left alone");
});

test("a graduation year list outside an Education heading is still the graduation year", () => {
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(`<!doctype html><body><form>
    <div class="row"><label for="gy">Graduation year</label><select id="gy"><option value="">Year</option><option>2027</option></select></div>
    <div class="row"><label for="gm">Graduation month</label><select id="gm"><option>May</option></select></div>
  </form></body>`).window.document;
  const key = (id) => match(scan(doc).find((d) => d.el.id === id)).key;
  assert.equal(key("gy"), "graduation_year");
  assert.equal(key("gm"), "graduation_month");
});

test("common questions seen on live postings map to saved answers (Greenhouse, Lever, 2026-12-13)", () => {
  const d = (label, kind = "select") => ({ kind, label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "" });
  assert.equal(match(d("Language Skill(s) (Check all that apply)", "checkboxes")).key, "languages");
  assert.equal(match(d("What languages do you speak?", "checkboxes")).key, "languages");
  assert.equal(match(d("Which programming languages do you know?", "checkboxes")).key, null, "programming languages are not the languages spoken");
  assert.equal(match(d("Please tell us how you heard about this opportunity.")).key, "how_heard");
  assert.equal(match(d("How did you hear about this job?", "text")).key, "how_heard");
  assert.equal(match(d("Are you currently located in the US?", "combobox")).key, "located_in_us");
  assert.equal(match(d("Do you currently reside in the United States?", "radio")).key, "located_in_us");
  assert.equal(match(d("Are you currently based in or willing to relocate to the Bay Area for this position?", "combobox")).key, "near_or_relocate");
  assert.equal(match(d("Which university are you currently attending or did you last attend? Please select \"Other\" if your university is not listed.")).key, "school");
});

test("Lever's Palantir form: pronunciation, high school year and the disability form's name are not the applicant's facts (2026-12-13)", () => {
  const { JSDOM } = require("jsdom");
  const doc = new JSDOM(`<!doctype html><body><form>
    <ul><li class="application-question"><label><div class="application-label">Name Pronunciation | How do you pronounce your name?</div>
      <div class="application-field"><input type="text" name="cards[a][field2]" id="pron"></div></label></li>
    <li class="application-question"><label><div class="application-label">Year of High School Graduation</div>
      <div class="application-field"><select name="cards[b][field0]" id="hs"><option value="">Select...</option><option>2019</option><option>2020</option></select></div></label></li>
    <li class="application-question"><label><div class="application-label">Graduation Year</div>
      <div class="application-field"><select name="cards[c][field0]" id="grad"><option value="">Select...</option><option>2026</option></select></div></label></li>
    </ul>
    <div class="section"><h4>Voluntary Self-Identification of Disability</h4>
      <p>Form CC-305</p>
      <div class="application-question"><label>Name<input type="text" name="eeo[disabilitySignature]" id="sig"></label></div>
      <div class="application-question"><label>Date<input type="text" name="eeo[disabilitySignatureDate]" id="sigdate"></label></div>
    </div>
    <div><label>Full name<input type="text" name="name" id="full"></label></div>
  </form></body>`).window.document;
  const key = (id) => match(scan(doc).find((d) => d.el.id === id)).key;
  assert.notEqual(key("pron"), "full_name");
  // Only the applicant knows how their name is said: not one for the AI to make up.
  assert.equal(key("pron"), null);
  assert.notEqual(key("hs"), "graduation");
  assert.notEqual(key("hs"), "graduation_year");
  assert.notEqual(key("sig"), "full_name");
  assert.equal(key("sigdate"), "today");
  assert.equal(key("full"), "full_name");
});

test("Paylocity's 'Apply with resume' upload that rewrites the form is skipped; its resume field still gets the file", () => {
  const dom = load("paylocity-like.html");
  const [force, resume] = scan(dom.window.document).filter((d) => d.kind === "file");
  assert.equal(match(force).key, null);
  assert.equal(match(resume).key, "resume");
});

test("'(required)' in a label marks a field required, as a star does (Paylocity)", () => {
  const dom = load("paylocity-like.html");
  const byId = Object.fromEntries(scan(dom.window.document).map((d) => [d.id, d.required]));
  assert.equal(byId["info.firstName"], true);
  assert.equal(byId["info.middleName"], false);
  assert.equal(byId["info.salary"], false);
});

test("a statement to certify is a consent even when it names a supervisor (Lever, AnaVation)", () => {
  const d = (label, kind) => ({ kind, label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "" });
  assert.equal(match(d("I hereby certify that, if employed, I will report to my supervisor, a representative of Human Resources or an officer if I am ever harassed", "select")).key, "consent");
  assert.equal(match(d("Supervisor's name", "text")).via, "other-person");
});

test("a list of places the applicant would work is not their address (BGE, Greenhouse)", () => {
  const d = (label, extra = {}) => ({ kind: "combobox", label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "", ...extra });
  for (const label of ["Location Preference*", "Any other Location?", "Preferred office location", "City preference"]) {
    assert.deepEqual(match(d(label, { id: "location" })), { key: null, via: "preference" }, label);
  }
  assert.equal(match(d("Location (City)*")).key, "location");
});

test("a written question or a relocation question about places is not skipped as a location preference", () => {
  const d = (label, kind) => ({ kind, label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "" });
  assert.equal(match(d("What are your location preferences and why?*", "textarea")).key, "question");
  assert.equal(match(d("Are you willing to relocate to your preferred location?", "select")).key, "willing_to_relocate");
});

test("'(required)' is not part of what a label asks", () => {
  const d = (label) => ({ kind: "text", label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "" });
  assert.equal(match(d("Address (required)")).key, match(d("Address *")).key);
  assert.equal(match(d("Address (required)")).key, "address_line1");
});

test("a long question asking where the applicant lives now is their location; a wish or a move is not (2026-12-24)", () => {
  const d = (label, kind = "text") => ({ kind, label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "" });
  assert.equal(match(d("What city and state do you currently reside in?")).key, "location");
  assert.equal(match(d("In which city are you currently located?")).key, "location");
  assert.equal(match(d("What city & state are you currently based in?", "combobox")).key, "location");
  assert.equal(match(d("What is your current city and state of residence?")).key, "location");
  assert.notEqual(match(d("What city and state do you live in, and are you willing to relocate?")).key, "location");
  assert.notEqual(match(d("What city do you prefer to work from?")).key, "location");
  assert.notEqual(match(d("Which office location do you plan to work from?")).key, "location");
});

test("Lever's Other website is the other link, not the portfolio a second time (2026-12-24)", () => {
  const d = (label) => ({ kind: "text", label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "" });
  assert.equal(match(d("Portfolio URL")).key, "portfolio_url");
  assert.equal(match(d("Website")).key, "portfolio_url");
  assert.equal(match(d("Other website")).key, "other_url");
  assert.equal(match(d("Other URL")).key, "other_url");
});
