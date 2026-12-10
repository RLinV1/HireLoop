// Shared test helpers: a fixture page in jsdom, and one applicant's saved
// data as GET /autofill/me answers it.
"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

function load(name, { url = "https://example.test/apply" } = {}) {
  const html = fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");
  const dom = new JSDOM(html, { url, runScripts: "dangerously", pretendToBeVisual: true });
  // jsdom has CSS.escape only on some versions; scan.js uses it for ids.
  if (!dom.window.CSS || !dom.window.CSS.escape) dom.window.CSS = { escape: (s) => String(s).replace(/["\\]/g, "\\$&") };
  globalThis.CSS = dom.window.CSS;
  return dom;
}

function sampleData() {
  return {
    applicant_id: "00000000-0000-4000-8000-000000000001",
    profile: {
      id: "00000000-0000-4000-8000-000000000001",
      email: "sam@example.com",
      contact_email: null,
      full_name: "Sam Seeker",
      first_name: "Sam",
      middle_name: null,
      last_name: "Seeker",
      phone_number: "631-555-0100",
      headline: "Backend developer",
      linkedin_url: "https://linkedin.com/in/sam",
      portfolio_url: null,
      github_url: "https://github.com/sam",
      other_url: null,
      location: "Stony Brook, NY",
    },
    answers: {
      work_authorized_us: "yes",
      needs_sponsorship: "no",
      gender: "declined",
      hispanic_latino: "no",
      race: "asian",
      veteran_status: "not_veteran",
      disability_status: "no",
      age_18_or_over: "yes",
      willing_to_relocate: null,
      address_line1: "1 Main St",
      postal_code: "11790",
      earliest_start: "2027-06-01",
      expected_hourly_pay: 30,
      pronouns: "they_them",
    },
    bank: {
      entries: [
        { section: "experience", title: "Software Intern", organization: "Acme", start_month: "2025-06-01", end_month: null, end_kind: "present", bullets: [] },
        { section: "experience", title: "Tutor", organization: "Library", start_month: "2023-01-01", end_month: "2024-05-01", end_kind: "month", bullets: [] },
        {
          section: "education", title: "Stony Brook University", organization: null, degree: "B.S.", field_of_study: "Computer Science",
          gpa: 3.8, start_month: "2023-09-01", end_month: "2027-05-01", end_kind: "expected", bullets: [],
        },
      ],
      skills: [{ name: "Python" }, { name: "SQL" }],
    },
    resume: { id: "00000000-0000-4000-8000-0000000000aa", filename: "Sam_Seeker_Resume.pdf", is_default: true },
    web_url: "http://localhost:3000",
  };
}

module.exports = { load, sampleData };
