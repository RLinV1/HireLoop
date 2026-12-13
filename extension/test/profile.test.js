"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { sampleData } = require("./helpers.js");
const { buildFacts, splitLocation } = require("../src/content/profile.js");

test("facts come from the profile, the answers and the bank", () => {
  const f = buildFacts(sampleData());
  assert.equal(f.first_name, "Sam");
  assert.equal(f.full_name, "Sam Seeker");
  assert.equal(f.email, "sam@example.com");
  assert.equal(f.city, "Stony Brook");
  assert.equal(f.state, "NY");
  assert.equal(f.current_company, "Acme");
  assert.equal(f.current_title, "Software Intern");
  assert.equal(f.school, "Stony Brook University");
  assert.equal(f.degree, "B.S.");
  assert.equal(f.graduation, "2027-05");
  assert.equal(f.gpa, "3.8");
  assert.equal(f.needs_sponsorship, "no");
  assert.deepEqual(f.skills, ["Python", "SQL"]);
});

test("unsaved facts are absent, never filled in", () => {
  const data = sampleData();
  data.profile.location = "Remote";
  data.bank.entries = data.bank.entries.filter((e) => e.end_kind !== "present");
  const f = buildFacts(data);
  assert.equal(f.city, undefined);
  assert.equal(f.current_company, undefined, "a past job is not a current one");
  assert.equal(f.current_title, "Backend developer", "the headline the applicant wrote");
  assert.equal(f.willing_to_relocate, undefined);
  assert.equal(f.portfolio_url, undefined);
});

test("contact email wins over the sign-in email", () => {
  const data = sampleData();
  data.profile.contact_email = "jobs@sam.dev";
  assert.equal(buildFacts(data).email, "jobs@sam.dev");
});

test("location splits only when it has a city, state shape", () => {
  assert.deepEqual(splitLocation("Austin, TX"), { city: "Austin", state: "TX", country: "United States" });
  assert.deepEqual(splitLocation("Austin"), {});
  assert.deepEqual(splitLocation(null), {});
});

test("a US state in the location names the country, and says the applicant is in the US", () => {
  assert.deepEqual(splitLocation("Stony Brook, NY"), { city: "Stony Brook", state: "NY", country: "United States" });
  assert.deepEqual(splitLocation("Austin, Texas"), { city: "Austin", state: "Texas", country: "United States" });
  assert.deepEqual(splitLocation("Toronto, ON"), { city: "Toronto", state: "ON", country: null }, "not a US state: no country");
  const facts = buildFacts({ profile: { location: "Stony Brook, NY" }, answers: {} });
  assert.equal(facts.country, "United States");
  assert.equal(facts.located_in_us, "yes");
  assert.equal(buildFacts({ profile: { location: "Toronto, ON, Canada" }, answers: {} }).located_in_us, "no");
  assert.equal(buildFacts({ profile: { location: "Toronto, ON" }, answers: {} }).located_in_us, undefined, "unknown country: no answer");
});
