"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");
const { match } = require("../src/content/matcher.js");

const keyOf = (kind, label, more = {}) => match({ kind, label, name: "", id: "", options: [], ...more }).key;
const list = (text) => text.trim().split(/\s*[|\n]\s*/);

const NOT_THEIRS = list(`
  Country of birth | City of birth | State of birth | Place of birth | Birth country | Birth city | Country where you were born | In which country were you born? | What city were you born in? | Town of birth | Nationality at birth
  Driver's license state | State of issue (driver's license) | Issuing state | License state | State of licensure | What state are you licensed in? | Passport issuing country | Country of issuance | Passport country | Nursing license state
  Employer phone | Employer phone number | Employer's phone | Company phone | School phone number | Company email | School email address | Employer address | Employer city | Employer state | Employer zip code | School city | School state | University country | Company location | City of employer | State of school | Country of degree | Location of previous employment | Current employer city | Street address of employer
  Years at current company | Years with current employer | How long at current company | Time at current employer | Number of employees at current company | Current company size | Current company industry | Current company website | Current employer address | Current employer start date | Years in current role | Time in current position | Current title start date
  Previous address | Previous city | Former city | Previous state | Previous country | Previous zip code | Previous phone | Previous email | Previous first name
  Mother's first name | Father's last name | Partner's last name | Child's first name | Dependent first name | Physician phone | Landlord phone | Professor email | Advisor email | Coach email | Gender of your dependents
  Country you would like to work in | State you want to work in | Country applying for | Desired country | Desired state | Target country | Sales region | Region you cover
  Last 4 digits of phone | Phone provider | Cell phone carrier | Phone interview date | Secondary email | Alternate phone
  School start date | School type | Type of school | School district | Trade school name | College credits completed | Years attended college | Name of college advisor | University ID | Degree country | Degree expiration date | Minor field of study | Secondary major | Second degree | Graduation honors
  Name of bank | Name on card | Name of certification | Military branch | Military rank | Military discharge date | Work permit number | Sponsor name | Years using GitHub | Website where you saw this job | Business unit
`);

const THEIRS = {
  country: "Country | Country of residence | Country/Region | What country do you live in?",
  state: "State | State/Province | State of residence | Which state do you currently reside in?",
  city: "City | City/Town | Home city",
  location: "Location | Current location | Current city of residence | Where are you based?",
  postal_code: "Zip code | Postal code | Zip/Postal Code",
  address_line1: "Address | Street address | Home address | Address Line 1",
  address_line2: "Address line 2 | Apt/Suite/Unit | Unit number",
  phone: "Phone | Phone number | Mobile phone number | Contact phone number | Primary phone | Work phone",
  email: "Email | Email address | Confirm your email | Primary email",
  first_name: "First name | Legal first name | First name (as it appears on your passport)",
  last_name: "Last name | Surname | Family name",
  full_name: "Name | Full name | Full legal name | Candidate name",
  current_company: "Current company | Current employer | Most recent employer | Company name | Current or most recent company",
  current_title: "Current title | Current job title | Most recent position | Job title",
  school: "School | University | College/University | School name | Name of school | University attended",
  degree: "Degree | Degree type | Highest level of education",
  field_of_study: "Major | Field of study | Major/Minor | Discipline",
  linkedin_url: "LinkedIn | LinkedIn profile URL",
  github_url: "GitHub | GitHub URL | GitHub profile",
  portfolio_url: "Website | Portfolio | Personal website",
};

test("a question that only looks like one of the person's facts is never given that fact", () => {
  for (const label of NOT_THEIRS) {
    for (const kind of ["text", "select"]) {
      for (const id of ["", label.toLowerCase().replace(/\W+/g, "_")]) {
        assert.ok([null, "question", "never"].includes(keyOf(kind, label, { id })), `${kind} "${label}" id "${id}" got ${keyOf(kind, label, { id })}`);
      }
    }
  }
});

test("a look-alike whose box is only named after the plain fact is left too", () => {
  for (const [label, id] of [["Country of birth", "country"], ["Employer phone", "phone"], ["Company email", "email"], ["License state", "state"], ["Mother's first name", "first_name"], ["Previous city", "city"]]) {
    assert.equal(keyOf("text", label, { id, name: id }), null, label);
  }
});

test("a plain question under someone else's or a past job's heading is left", () => {
  for (const section of ["Employment History", "Work Experience", "Previous Employer", "Employment 1", "Education", "Driver's License", "Passport Information", "Emergency Contact"]) {
    for (const label of ["City", "State", "Country", "Address", "Zip code", "Phone", "Email"]) assert.equal(keyOf("text", label, { section }), null, `${section}: ${label}`);
  }
  for (const section of ["Employment Application", "Personal Information", "Contact Information", "Apply for this job", "Address"]) {
    assert.equal(keyOf("text", "City", { section }), "city", section);
    assert.equal(keyOf("text", "Phone", { section }), "phone", section);
  }
});

test("the plain questions are still answered", () => {
  for (const [key, labels] of Object.entries(THEIRS)) for (const label of list(labels)) assert.equal(keyOf("text", label), key, label);
  assert.equal(keyOf("select", "Country"), "country");
  assert.equal(keyOf("select", "Veteran status"), "veteran_status");
  assert.equal(keyOf("select", "Have you served in the military?"), "veteran_status");
  assert.equal(keyOf("date", "Graduation date"), "graduation");
});

test("a required look-alike is left for the person, and the real one beside it is filled", async () => {
  const { document } = new JSDOM(`<form>
    <label for="a">Country</label><input id="a" required>
    <label for="b">Country of birth</label><input id="b" name="country_of_birth" required>
    <label for="c">Phone</label><input id="c" type="tel" required>
    <label for="d">Employer phone number</label><input id="d" type="tel" required></form>`, { pretendToBeVisual: true }).window;
  const rows = await fillAll(scan(document), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  const value = (id) => document.getElementById(id).value;
  assert.ok(value("a") && value("c"));
  assert.deepEqual([value("b"), value("d")], ["", ""]);
  assert.deepEqual(rows.map((r) => r.status === "needs"), [false, true, false, true]);
});
