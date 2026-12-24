"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { match, matchAll } = require("../src/content/matcher.js");
const { choose, textFor, factFor } = require("../src/content/options.js");
const { buildFacts } = require("../src/content/profile.js");
const { fillAll } = require("../src/content/fill.js");

const YES_NO = ["Yes", "No"];

function applicant(answers = {}) {
  const data = sampleData();
  Object.assign(data.answers, { work_authorization_status: "us_citizen", onsite_ok: "yes", willing_to_relocate: "yes", how_heard: "LinkedIn" }, answers);
  return buildFacts(data);
}

function answer(label, { kind = "radio", options = YES_NO, section = "", required = true, facts = applicant() } = {}) {
  const pickable = !["text", "textarea", "number", "tel", "email"].includes(kind);
  const d = { kind, label, section, required, options: pickable ? options.map((o) => ({ label: o })) : [] };
  const { key } = match(d);
  if (key === null || ["question", "consent", "never"].includes(key)) return null;
  const value = factFor(key, facts);
  if (value == null) return null;
  if (!pickable) return textFor(key, facts, d);
  const i = choose(key, value, d.options, facts);
  return i < 0 ? null : options[i];
}

function table(rows) {
  for (const [label, want, extra] of rows) assert.equal(answer(label, extra), want, label);
}

const needsVisa = applicant({ needs_sponsorship: "yes", work_authorization_status: "f1_student" });

test("sponsorship: asked any way round, the answer keeps its meaning", () => {
  const based = "Will you now or in the future, including at a later date, require Phoenix Contact to sponsor or maintain your employment-based work authorization (e.g., visa sponsorship) to work in the United States?";
  table([
    [based, "No"],
    [based, "Yes", { facts: needsVisa }],
    ["Can you legally work in the US now or anytime in the future without sponsorship?", "Yes"],
    ["Can you legally work in the US now or anytime in the future without sponsorship?", "No", { facts: needsVisa }],
    ["Are you authorized to work in the United States without the need for visa sponsorship?", "Yes"],
    ["Are you authorized to work in the U.S. and will not require sponsorship?", "No", { facts: needsVisa }],
    ["Are you authorized to work in the US? Will you require sponsorship?", null],
    ["Do you require any sponsorship?", "No", { kind: "textarea" }],
    ["Will you now or in the future require sponsorship for employment visa status (e.g., H-1B or other employment-based visa sponsorship)?", "No", { kind: "textarea" }],
    ["If you require sponsorship, please specify the type of visa you would need.", null, { kind: "text" }],
    ["Please describe your visa sponsorship needs", null, { kind: "textarea" }],
  ]);
});

test("another country's work rules are never answered from the US answers", () => {
  table([
    ["Do you have the right to work in the UK without visa sponsorship now or in the future?", null],
    ["Will you now or in the future require visa sponsorship for employment at Real Chemistry Singapore?", null],
    ["Are you legally authorized to work in Japan?", null],
    ["Are you eligible to work in the Netherlands?", null],
    ["Do you need visa sponsorship to work in the Philippines?", null],
  ]);
});

test("able to work is work authorization only when it says so", () => {
  table([
    ["Are you able to work 40 hours per week for our 12-week internship program?", null],
    ["Are you able to work in the office?", "Yes"],
    ["Are you able to work at the designated office location and follow the required hybrid/in-office schedule?", "Yes"],
    ["Are you able to work on-site five days per week and travel frequently between Torrance, Mojave, and other test facilities?", null],
    ["Are you legally able to work in the United States?", "Yes"],
    ["I certify that the information on this application is complete. I authorize the Company to confirm all statements and my eligibility, and that I am authorized to work.", null],
    ["If you are under 18, can you provide a work permit?", null],
  ]);
});

test("on-site and relocation: never a claim about where the applicant lives", () => {
  table([
    ["Are you local to Kitchener and willing to work onsite?", null],
    ["Do you reside in the location for this job posting or within commutable distance?", null],
    ["Are you willing to work from the office(s) listed on the job description?", "Yes"],
    ["Are you currently located near or willing to relocate near the stated office location?", "Yes"],
    ["Are you currently located near or willing to relocate near the stated office location?", null, { facts: applicant({ willing_to_relocate: "no" }) }],
    ["Do you require relocation assistance?", null],
  ]);
});

test("citizenship and U.S. person come from the saved status", () => {
  const person = "Are you a U.S. Person, defined as a U.S. Citizen, a lawful permanent resident, or a protected individual under 8 U.S.C. 1324b(a)(3)?";
  table([
    [person, "Yes"],
    [person, "Yes", { facts: applicant({ work_authorization_status: "asylee_refugee" }) }],
    [person, "No", { facts: needsVisa }],
    [person, null, { facts: applicant({ work_authorization_status: null }) }],
    ["Are you a U.S. citizen?", "No", { facts: applicant({ work_authorization_status: "permanent_resident" }) }],
    ["Are you a U.S. citizen or permanent resident?", "Yes", { facts: applicant({ work_authorization_status: "permanent_resident" }) }],
    ["U.S. citizenship is required for this position. Do you meet this requirement?", "Yes"],
    ["What is your current US work authorization?", "US Citizen / Permanent Resident", { options: ["US Citizen / Permanent Resident", "H-1B", "F-1 OPT / STEM OPT", "TN", "Other"] }],
    ["What is your current US work authorization?", "F-1 OPT / STEM OPT", { facts: needsVisa, options: ["US Citizen / Permanent Resident", "H-1B", "F-1 OPT / STEM OPT", "TN", "Other"] }],
  ]);
});

test("school, GPA and degree boxes get their own fact or nothing", () => {
  const text = { kind: "text" };
  table([
    ["University/college GPA?", "3.8", text],
    ["GPA (Undergraduate)", "3.8", text],
    ["GPA (Doctorate)", null, text],
    ["GPA (Graduate)", null, text],
    ["Other Degree(s)", null, text],
    ["What school or university are you currently attending or from which you recently graduated? Please note: Rippling collects this information to understand where applicants come from.", "Stony Brook University", text],
    ["Are you currently enrolled in an undergraduate or graduate degree program?", null, text],
    ["What year are you expected to graduate?", "2027", { kind: "textarea" }],
    ["When do you plan to graduate?", "05/01/2027", text],
  ]);
});

test("start dates, pay, place and pronouns in plain words", () => {
  const text = { kind: "text" };
  table([
    ["When are you able to start an internship?", "06/01/2027", text],
    ["When are you looking to start your internship?", "06/01/2027", text],
    ["If offered the position, when would you be able to start?", "06/01/2027", text],
    ["When is your earliest availability to start this new position?", "06/01/2027", text],
    ["Available From", "06/01/2027", text],
    ["Date Available For Hire", "06/01/2027", text],
    ["Start date", null, { kind: "text", section: "Employment" }],
    ["Are you available to start working full-time in January 2027?", null, text],
    ["What are you looking for as an hourly rate?", "30", text],
    ["What is your gross rate per hour (USD)?", "30", { kind: "textarea" }],
    ["Where do you currently live (city, country)?", "Stony Brook, NY", { kind: "textarea" }],
    ["Pronouns", "they/them", text],
    ["Address Line 3", null, text],
    ["What is your current physical address (Street Address, City, State, Zip Code):", "1 Main St, Stony Brook, NY 11790", { kind: "textarea" }],
    ["Can you speak or write fluently in more than one language?", null],
    ["Do you have experience in All-Source Intelligence? If so, please explain.", null, { kind: "textarea" }],
    ["How did you hear about this role?", "LinkedIn", text],
    ["By selecting YES, I consent to receive recruiting SMS messages from fairlife, LLC at the phone number provided", null, { kind: "combobox" }],
  ]);
});

test("words that turn a question round, or point it at something else, are read", () => {
  const text = { kind: "text" };
  const cleared = { facts: applicant({ security_clearance: "none" }) };
  table([
    ["Are you under 18?", null],
    ["Are you younger than 18 years of age?", null],
    ["Are you at least 18 years of age?", "Yes"],
    ["Do you hold an active security clearance?", "No", cleared],
    ["Are you able to obtain a security clearance?", null, cleared],
    ["Have you ever held a security clearance?", null, cleared],
    ["Are you willing to relocate to London, UK?", null],
    ["Are you willing to relocate internationally?", null],
    ["Can you work on-site in Bangalore?", null],
    ["Are you willing to relocate to Austin, TX?", "Yes"],
    ["High school name", null, text],
    ["High school graduation year", null, text],
    ["Major GPA", null, text],
    ["Name pronunciation", null, text],
    ["Former last name", null, text],
    ["Company website", null, text],
    ["Which city are you applying for?", null, text],
    ["Preferred work city", null, text],
    ["Do you have a family member who is a veteran?", null],
    ["Family name", "Seeker", text],
    ["Describe your experience with email marketing", null, text],
    ["Work authorization status", "US Citizen", { options: ["US Citizen", "Permanent Resident", "H-1B"] }],
    ["Ethnicity", "Not Hispanic or Latino", { options: ["Hispanic or Latino", "Not Hispanic or Latino"] }],
    ["Degree", "BS", { kind: "select", options: ["BA", "BS", "MS"] }],
    ["Degree type", "Bachelor of Science", { kind: "select", options: ["Bachelor of Arts", "Bachelor of Science"] }],
    ["Desired hourly pay ($/hr)", "30", text],
    ["Year of graduation", "2027", { kind: "number" }],
    ["Are you currently in the United States?", "Yes"],
  ]);
});

test("past jobs, finished degrees and named citizenship are not read as plain yes answers", () => {
  const text = { kind: "text" };
  const f1 = { facts: needsVisa };
  const graduate = sampleData();
  Object.assign(graduate.bank.entries[2], { end_kind: "month", end_month: "2024-05-01" });
  const masters = sampleData();
  masters.bank.entries.push({ ...masters.bank.entries[2], id: "ms", degree: "M.S.", end_kind: "expected", end_month: "2027-05-01" });
  Object.assign(masters.bank.entries[2], { end_kind: "month", end_month: "2024-05-01" });
  table([
    ["Have you ever been employed by an Allegiant company, Sun Country, or through a Third Party Contractor Agency onsite?", null],
    ["Do you currently meet the worksite location requirements for being On-site or Hybrid as defined in the job description?", null],
    ["Are you able to work out of our Santa Barbara office 5 days a week?", "Yes"],
    ["Are you based in NYC / willing to relocate to NYC?", null, { facts: applicant({ willing_to_relocate: "no" }) }],
    ["Are you legally authorized to work in the U.S. as a U.S. citizen or Fully Naturalized U.S. Citizen?", "No", f1],
    ["Are you legally authorized to work in the U.S. as a U.S. citizen or Fully Naturalized U.S. Citizen?", "Yes"],
    ["What is the highest level of education you have completed?", null, { options: ["High school", "Bachelor's degree"] }],
    ["What is the highest level of education you have completed?", "Bachelor's degree", { options: ["High school", "Bachelor's degree"], facts: buildFacts(graduate) }],
    ["What is the highest level of education you have completed?", "Bachelor's degree", { options: ["Bachelor's degree", "Master's degree"], facts: buildFacts(masters) }],
    ["What degree are you currently pursuing or what is your highest earned degree?", "Bachelor's degree", { options: ["High school", "Bachelor's degree"] }],
    ["If your institution is not listed above, please specify below:", null, text],
    ["How Did You Hear About Us?", "Linkedin", { kind: "checkboxes", options: ["Indeed", "Linkedin"] }],
    ["Which location are you applying for?", null, text],
    ["Indicate your expected graduation date:", "May 2027", { kind: "select", options: ["December 2026", "May 2027", "May 2028"] }],
    ["What year do you plan on finishing your university studies?", "2027", { kind: "combobox", options: ["2026", "2027"] }],
  ]);
});

test("a race checkbox that says not Hispanic is ticked when the applicant saved exactly that", async () => {
  const doc = page(`<fieldset><legend>Race/Ethnicity</legend><label><input type=checkbox name=r>Hispanic or Latino</label>
    <label><input type=checkbox name=r>White (Not Hispanic or Latino)</label><label><input type=checkbox name=r>Asian (Not Hispanic or Latino)</label></fieldset>`);
  const [r] = await fillAll(scan(doc), applicant());
  assert.equal(r.value, "Asian (Not Hispanic or Latino)");
});

test("a question that only shares words with a saved answer is left alone", () => {
  const text = { kind: "text" };
  const area = { kind: "textarea" };
  const masters = sampleData();
  masters.bank.entries.find((e) => e.section === "education").end_kind = "month";
  table([
    ["Can you commute to this location?", "Yes", area],
    ["This is NOT a remote position. Are you CURRENTLY able to commute to our El Segundo, CA office, at minimum, 3x/week??", null],
    ["Do you have access to reliable transportation to be on-site as needed?", null],
    ["Did you hear about us at an event? If so - what organization or event?", null, text],
    ["Current Location - City/State/Country", "Stony Brook, NY", text],
    ["Please provide your full mailing address", "1 Main St, Stony Brook, NY 11790", text],
    ["What are your salary expectations, and when would you be available to start?", null, text],
    ["We have multiple positions in various countries. Please select the alternative country locations you would like", null, { kind: "checkboxes", options: ["United States (Phoenix)", "Japan"] }],
    ["Are you currently a U.S. government military or civilian employee?", null],
    ["Do you require work authorization?", "No"],
    ["Do you require work authorization?", "Yes", { facts: needsVisa }],
    ["Do you plan to go to graduate school?", null, { kind: "combobox" }],
    ["What is your highest degree of education?", "Bachelors Degree", { options: ["High School Diploma / GED", "Bachelors Degree"] }],
    ["What US state is your permanent residence in?", "New York", { kind: "combobox", options: ["New Jersey", "New York"] }],
    ["Are you currently a student?", "Yes"],
    ["Are you currently a student?", "No", { facts: buildFacts(masters) }],
    ["Are you currently a PhD student?", null],
    ["(If not local to Utah) Are you willing to relocate to Utah for the length of the internship?", "Yes"],
  ]);
});

test("near misses from the third live sample", () => {
  const text = { kind: "text" };
  const area = { kind: "textarea" };
  const stays = applicant({ willing_to_relocate: "no" });
  const asian = applicant({ race: "asian", hispanic_latino: "no" });
  const states = { kind: "select", options: ["I don't live in the United States", "New Jersey", "New York"] };
  table([
    ["This role is based in Barcelona for the full 18 months of the program. Are you able and willing to be located in Barcelona for the duration of the program?", null],
    ["Do you have a degree or equivalent experience in Linguistics, English Literature, or a related field? Please specify which one, or reply No if you don't.", null, area],
    ["What is the highest level of education obtained? Please specify the degree", null, text],
    ["Preferred Last Name", "Seeker", text],
    ["Cumulative GPA (on a 10 scale). Example: 7.5", null, text],
    ["What is your current cumulative GPA? Please include the scale at your institution (ex. 3.75/4.00)", "3.8", text],
    ["If you don't currently hold a security clearance, are you open to being considered for security clearance sponsorship?", null],
    ["Do you speak any additional languages outside of English/German?", null, area],
    ["What is your language of native speaker fluency?", null, text],
    ["Will you be able to reliably commute to 2611 3rd Ave SE for this job?", null, { facts: stays }],
    ["School, degree program and expected (or actual) graduation date", null, text],
    ["Are you eligible for work in the USA?", "Yes"],
    ["Which U.S. State are you currently based in?", "New York", states],
    ["Are you presently a registered student?", "Yes"],
    ["Currently in school?", "Yes"],
    ["Are you currently attending college?", "Yes"],
    ["How long would your commute be?", null, { kind: "select", options: ["0-30 mins", "30-60 mins"] }],
    ["Race", "Asian (Not Hispanic or Latino)A person from the Far East", { facts: asian, options: [
      "Race Hispanic or LatinoA person of Cuban origin.White (Not Hispanic or Latino)A person from Europe.Asian (Not Hispanic or Latino)A person from the Far East.",
      "White (Not Hispanic or Latino)A person from Europe", "Asian (Not Hispanic or Latino)A person from the Far East"] }],
  ]);
});

test("near misses from the fourth live sample", () => {
  const text = { kind: "text" };
  const area = { kind: "textarea" };
  table([
    ["Master's Degree Class (if applicable)", null, text],
    ["If obtained (or soon to be obtained), could you specify the final grade (in points) of your bachelor's degree?", null, area],
    ["Please indicate your average grades upon completion of the degree", null, area],
    ["Name of School, City and State", null, text],
    ["Latest internship completion date possible", null, text],
    ["Are you currently legally authorized to work in Czechia or Slovakia?", null],
    ["Are you subject to any conditions, whether or not tied to your current visa status, that would require you to depart the United States for a certain period of time in the future?", null],
    ["Expected completion date", "05/01/2027", text],
    ["Current Location (City, State)", "Stony Brook, NY", text],
  ]);
});

test("lists worded their own way still find the saved answer", () => {
  table([
    ["Do you live around Cincinnati, Ohio or are you willing to relocate to Cincinnati?", "I would be willing to relocate.", { kind: "combobox", options: ["I live in Cincinnati!", "I would be willing to relocate.", "I don't live in Cincinnati and would not relocate."] }],
    ["What is your current graduation date?", "Spring 2027", { kind: "combobox", options: ["Spring 2026 or earlier", "Winter 2026", "Spring 2027", "Winter 2027", "Spring 2028"] }],
    ["Do you currently, or will you in the future, require an employer to sponsor or continue sponsoring your employment authorization (for example: H-1B, TN, E-3, O-1, OPT, CPT, or other work visas)?",
      "No – I am authorized to work and will not require sponsorship now or in the future", { kind: "combobox", options: [
        "No – I am authorized to work and will not require sponsorship now or in the future",
        "Yes – I am authorized to work now, but will require sponsorship in the future",
        "Yes – I am not currently authorized to work in the U.S. and will require sponsorship",
        "N/A – I am not located in the U.S."] }],
  ]);
});

test("work answers are about the United States: a job elsewhere leaves them to the applicant", async () => {
  const { inUnitedStates } = require("../src/content/matcher.js");
  assert.equal(inUnitedStates("Analyst. Austin, TX. Apply", []), true);
  assert.equal(inUnitedStates("Analyst. Remote, United States", []), true);
  assert.equal(inUnitedStates("Analyst. Central London. We'd love to hear from you. CONTACT US", ["Right to Work"]), false);
  assert.equal(inUnitedStates("Analyst. London. Offices in New York, NY", ["Do you have the right to work in the UK?"]), false);
  const form = () => scan(page(`<label>Right to Work<select required><option></option><option>Yes</option><option>No</option></select></label>
    <label>Are you authorized to work in the United States?<select required><option></option><option>Yes</option><option>No</option></select></label>`));
  const [unnamed, named] = await fillAll(form(), applicant(), { abroad: true });
  assert.equal(unnamed.status, "needs");
  assert.equal(named.value, "Yes");
  assert.equal((await fillAll(form(), applicant(), { abroad: false }))[0].value, "Yes");
});

test("a page that names no country is not taken for a job abroad", () => {
  const { abroad } = require("../src/content/matcher.js");
  assert.equal(abroad("First name Last name Email Will you require sponsorship?", ["Will you require sponsorship?"]), false);
  assert.equal(abroad("Analyst. Tallinn, Estonia", []), true);
  assert.equal(abroad("Analyst. Central London. Apply", []), true);
  assert.equal(abroad("Analyst. Austin, TX. Offices in London and Toronto", []), false);
  assert.equal(abroad("Analyst. Apply", ["Do you have the right to work in the UK?"]), true);
});

test("the United States is found under each of its names", () => {
  table([
    ["Country", "United States of America", { kind: "select", options: ["Uganda", "United States Minor Outlying Islands", "United States of America"] }],
    ["Country", "USA", { kind: "select", options: ["Canada", "USA"] }],
    ["What is your location?", "United States", { kind: "select", options: ["Select...", "Afghanistan", "United States", "Uruguay"] }],
  ]);
});

function page(html) {
  return new JSDOM(`<form>${html}</form>`, { pretendToBeVisual: true }).window.document;
}

test("a required preferred name gets the first name, to check; an optional one stays blank", async () => {
  const doc = page('<label for=a>Preferred First Name*</label><input id=a required><label for=b>Nickname</label><input id=b>');
  const results = await fillAll(scan(doc), applicant());
  assert.deepEqual(results.map((r) => [r.status, r.d.el.value]), [["review", "Sam"], ["unmatched", ""]]);
});

test("a month, day or year box is named by the date question above it", () => {
  const box = (part, asks) => match({ kind: "text", label: part, asks }).key;
  assert.deepEqual(["Month", "Day", "Year"].map((p) => box(p, "What is your earliest start date?")), ["earliest_start_month", "earliest_start_day", "earliest_start_year"]);
  assert.equal(box("Year", "Please share your anticipated graduation date."), "graduation_year");
  assert.equal(box("Month", "Date you left your last job"), null);
});

test("a question turned round by not, non or unable is left to the applicant", () => {
  for (const facts of [applicant(), needsVisa]) {
    table([
      "Are you a non-US citizen?", "Are you not a US citizen?", "Are you a non-U.S. person?",
      "Are you neither a US citizen nor a permanent resident?",
      "Is there any reason you would be unable to work in the US without sponsorship?",
      "Are you unable to work in the US without sponsorship?",
      "Do you not require visa sponsorship?", "Please confirm you are not in need of sponsorship",
      "I will not now or in the future require sponsorship",
      "Are you not willing to relocate?", "Are you unwilling to relocate?", "Would you be unable to relocate?", "Are you unable to work onsite?",
    ].map((label) => [label, null, { facts }]));
  }
  table([["Non-citizens are not eligible. Are you a US citizen?", "Yes"], ["Are you a US citizen? (Non-citizens will not be eligible to move forward.)", "Yes"]]);
});

test("currently doing something in the United States is not living there", () => {
  const facts = applicant({ security_clearance: "none" });
  table([
    ["Do you currently hold an active clearance in the US?", "No", { facts }],
    ...["Are you currently on probation in the United States?", "Are you currently under indictment in the United States?",
      "Are you currently employed in the United States?", "Are you currently studying in the United States?"].map((label) => [label, null]),
    ["Are you currently serving in the US military?", "No"],
    ["Are you open to working at other locations for which you did not apply, meaning you may have to relocate?", "Yes"],
    ["If you do not currently live in the city listed, would you plan to relocate for the internship?", "Yes"],
    ["Are you currently in the United States?", "Yes"],
    ["Are you currently located in the US?", "Yes"],
  ]);
});

test("details of a work permit, and other countries by name, get no plain yes", () => {
  const text = { kind: "text" };
  table([
    ...["Do you have OPT work authorization?", "Do you have H-1B work authorization?", "Are you authorized to work in the US for a limited time only?",
      "Is your US work authorization tied to a specific employer?", "Is your work authorization temporary?", "Will your work authorization expire within the next 12 months?",
      "Do you have permanent work authorization in the US?", "Are you eligible to work in Ukraine?", "Are you legally authorized to work in Estonia?",
      "Do you require sponsorship to work in Luxembourg?"].map((label) => [label, null]),
    ["Work authorization type", null, text],
    ["Work authorization expiration", null, text],
    ["Are you legally authorized to work in the U.S.?", "Yes"],
    ["Are You Legally Authorized To Work In The United States?", "Yes"],
    ["ARE YOU AUTHORIZED TO WORK IN THE UNITED STATES?", "Yes"],
    ["Are you a permanent resident or citizen of the United States?", "Yes", { facts: applicant({ work_authorization_status: "permanent_resident" }) }],
  ]);
});

test("school, pay and date look-alikes found in review stay blank", () => {
  const text = { kind: "text" };
  const area = { kind: "textarea" };
  const paid = { kind: "text", facts: applicant({ expected_hourly_pay: "30" }) };
  table([
    ["Are you a student at MIT?", null],
    ["Are you a student at a college or university?", "Yes"],
    ["When do you expect to complete your current degree?", "05/01/2027", text],
    ["Which year did you start your degree?", null, text],
    ["Date degree awarded", null, text],
    ["Please share which school you attended for your Masters?", null, text],
    ["Please describe your graduation plans", null, area],
    ["Employment start date", null, text],
    ["Current hourly rate", null, paid],
    ["What is the hourly rate you earned at your last job?", null, paid],
    ["Do you require a hybrid schedule as an accommodation?", null],
    ["Do you work in the office full-time at your current job?", null],
    ["Equal Employment Opportunity Statement. Are you authorized to work in the United States?", null, { options: ["Yes, I acknowledge."] }],
  ]);
  for (const section of ["Volunteer experience", "Leadership experience", "Research experience"]) {
    assert.equal(match({ kind: "number", label: "Start year", section }).key, null, section);
  }
});

test("a student whose expected graduation has passed is not called a student now", () => {
  const data = sampleData();
  const school = data.bank.entries.find((e) => e.end_kind === "expected");
  school.end_month = "2024-05-01";
  assert.notEqual(buildFacts(data).is_student, "yes");
});

test("near misses from a larger live sample", () => {
  const text = { kind: "text" };
  const area = { kind: "textarea" };
  table([
    ["School Major:", "Computer Science", area],
    ["School Minor:", null, area],
    ["If you're on a graduate visa, please state the month and year of expiry", null, text],
    ["What is your hometown? (District/State)", null, text],
    ["Will you state which of the following applies to you:", null, { kind: "select", options: ["New York", "New Jersey"] }],
    ["State", "NY", text],
    ["State of Residence", "New York", { kind: "select", options: ["New York", "New Jersey"] }],
    ["Do you have a bachelor's degree?", null],
  ]);
});

test("needing authorization later and being authorized for good are not today's authorization", () => {
  const yesNo = { kind: "buttons", options: ["Yes", "No"] };
  table([
    ["Will you in the future require authorization to legally work in the United States?", "No", yesNo],
    ["Are you permanently authorized to work for any employer in the United States?", "Yes", yesNo],
    ["Are you legally authorized to work in the U.S. for any employer without restriction?", "Yes", yesNo],
    ["Are you authorized to work in the United States for any US employer?", "Yes", yesNo],
    ["Do you have the unrestricted right to work in the United States?", "Yes", yesNo],
    ["Are you eligible to work in the US without any restrictions?", "Yes", yesNo],
    ["Are you legally authorized to work in the United States?", "Yes", yesNo],
    ["Will you in the future require authorization to legally work in the United States?", "Yes", { ...yesNo, facts: needsVisa }],
    ["Are you permanently authorized to work for any employer in the United States?", "No", { ...yesNo, facts: needsVisa }],
    ["Are you legally authorized to work in the U.S. for any employer without restriction?", "No", { ...yesNo, facts: needsVisa }],
    ["Are you authorized to work in the United States for any US employer?", "No", { ...yesNo, facts: needsVisa }],
    ["Do you have the unrestricted right to work in the United States?", "No", { ...yesNo, facts: needsVisa }],
    ["Are you eligible to work in the US without any restrictions?", "No", { ...yesNo, facts: needsVisa }],
    ["Do you have any additional notes about your visa sponsorship?", null, { kind: "text", facts: needsVisa }],
    ["Our roles require authorization to work in the United States. Are you authorized to work in the United States?", "Yes", yesNo],
  ]);
});

function keysOf(rows) {
  return matchAll(rows.map(([label, section = "", kind = "textarea"]) => ({ kind, label, section, options: [], name: "", id: "" }))).map((m) => m.key);
}
const THEIRS = new Set([null, "question"]);
const OWN = [["Full name", "", "text"], ["Email", "", "email"], ["Phone", "", "tel"], ["Current company", "", "text"]];

test("a reference's block that ends in Relationship is never the applicant's own details", () => {
  const block = [["First name"], ["Last Name"], ["Email"], ["Phone"], ["Employer Name"], ["Title"], ["Relationship"]];
  const keys = keysOf([...OWN, ["Job Title"], ["Employer Name"], ["School Name"], ...block, ...block]);
  assert.deepEqual(keys.slice(0, 7), ["full_name", "email", "phone", "current_company", "current_title", "current_company", "school"]);
  assert.ok(keys.slice(7).every((k) => THEIRS.has(k)), keys.join());
});

test("a reference's block with Relationship in the middle is theirs on both sides", () => {
  const keys = keysOf([...OWN, ["LinkedIn URL", "", "text"], ["Name"], ["Relationship to you"], ["Phone"], ["Email"], ["LinkedIn URL", "", "text"]]);
  assert.ok(keys.slice(5, 9).every((k) => THEIRS.has(k)), keys.join());
  assert.deepEqual([keys[4], keys[9]], ["linkedin_url", "linkedin_url"]);
});

test("references on a step of their own are theirs from the first one", () => {
  for (const rows of [
    [["Name"], ["Email"], ["Phone"], ["Relationship"]],
    [["Name"], ["Relationship"], ["Email"], ["Phone"]],
    [["First name"], ["Last name"], ["Email"], ["Relationship"], ["First name"], ["Last name"], ["Email"], ["Relationship"]],
  ]) assert.ok(keysOf(rows).every((k) => THEIRS.has(k)), keysOf(rows).join());
});

test("a section of references or an emergency contact is theirs, and other sections are not", () => {
  for (const section of ["Professional References", "Reference 1", "Emergency Contact", "Emergency contact information"]) {
    assert.deepEqual(keysOf([["First name", section, "text"], ["Email", section, "email"], ["Phone", section, "tel"]]), [null, null, null], section);
  }
  for (const section of ["Personal information", "Job reference: R-10293", "Preferences", "Reference number 4411"]) {
    assert.deepEqual(keysOf([["First name", section, "text"], ["Email", section, "email"]]), ["first_name", "email"], section);
  }
});

test("the phone after an emergency contact's name is theirs only once the applicant gave their own", () => {
  assert.deepEqual(keysOf([...OWN, ["Emergency contact name", "", "text"], ["Phone", "", "tel"]]).slice(4), [null, null]);
  assert.deepEqual(keysOf([["Full name", "", "text"], ["Emergency contact name", "", "text"], ["Phone", "", "tel"]]), ["full_name", null, "phone"]);
});

test("a question about a relationship leaves the applicant's own fields before it alone", () => {
  const keys = keysOf([...OWN, ["What is your relationship to the company?"]]);
  assert.deepEqual(keys.slice(0, 4), ["full_name", "email", "phone", "current_company"]);
  assert.deepEqual(keysOf([["Resume", "", "file"], ...OWN, ["Relationship"]]).slice(1, 5), ["full_name", "email", "phone", "current_company"]);
});

test("a second job or school block is left for the applicant, not filled with the first again", () => {
  const keys = keysOf([["School"], ["Degree", "", "combobox"], ["Employer Name"], ["School"], ["Degree", "", "combobox"], ["Employer Name"]]);
  assert.deepEqual(keys, ["school", "degree", "current_company", null, null, null]);
});

test("a degree's final grade is not the degree", () => {
  assert.deepEqual(keysOf([["If obtained (or soon to be obtained), could you specify the final grade (in points) of your bachelor's degree?", "", "text"]]), ["question"]);
});
