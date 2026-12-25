"use strict";

// Facts worked out from saved ones, each marked to check: a middle name from
// a three-word full name (#285) and a phone country code from the phone
// number or the country (#284) (2026-12-24).
const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts, dialCode, middleFrom } = require("../src/content/profile.js");
const { choose } = require("../src/content/options.js");

globalThis.CSS = globalThis.CSS || { escape: (s) => String(s) };

async function fill(html, edit = () => {}) {
  const { document } = new JSDOM(`<form>${html}</form>`, { pretendToBeVisual: true }).window;
  const data = sampleData();
  edit(data);
  const results = await fillAll(scan(document), buildFacts(data), { wait: () => Promise.resolve() });
  const by = (id) => results.find((r) => r.d.el.id === id);
  return { by, value: (id) => document.getElementById(id).value };
}

const threeWords = (data) => { data.profile.full_name = "Sam Paul Seeker"; };

test("a middle name comes from the middle of a three-word full name", () => {
  assert.equal(middleFrom({ full_name: "Sam Paul Seeker" }), "Paul");
  assert.equal(middleFrom({ full_name: "Sam Paul Seeker", first_name: "Sam", last_name: "Seeker" }), "Paul");
  assert.equal(middleFrom({ full_name: "Sam Paul Lee Seeker", first_name: "Sam", last_name: "Seeker" }), "Paul Lee");
  assert.equal(middleFrom({ full_name: "Ana Maria de la Cruz", first_name: "Ana", last_name: "de la Cruz" }), "Maria");
  assert.equal(middleFrom({ full_name: "Sam Paul Seeker Jr." }), "Paul", "a suffix is not a name");
});

test("no middle name is worked out when the full name can't say one", () => {
  assert.equal(middleFrom({ full_name: "Sam Seeker" }), null, "two words have no middle");
  assert.equal(middleFrom({ full_name: "Mary Ann Smith", first_name: "Mary Ann", last_name: "Smith" }), null, "a two-word first name");
  assert.equal(middleFrom({ full_name: "Sam Paul Seeker", first_name: "Samuel", last_name: "Seeker" }), null, "the full name doesn't start with the first name");
  assert.equal(middleFrom({ full_name: "Seeker, Sam Paul" }), null, "last name first");
  assert.equal(middleFrom({ full_name: "Sam Paul Seeker", middle_name: "P" }), null, "a saved middle name wins");
  assert.equal(middleFrom({ full_name: "" }), null);
});

test("the worked-out middle name is a fact to check; a saved one is not", () => {
  const data = sampleData();
  threeWords(data);
  const f = buildFacts(data);
  assert.equal(f.middle_name, "Paul");
  assert.match(f.to_check.middle_name, /full name: check it/);
  assert.equal(f.full_name, "Sam Seeker", "the full name still comes from the saved parts");

  data.profile.middle_name = "Alex";
  const saved = buildFacts(data);
  assert.equal(saved.middle_name, "Alex");
  assert.equal(saved.to_check.middle_name, undefined);

  data.profile.middle_name = "  ";
  assert.equal(buildFacts(data).middle_name, "Paul", "a blank middle name counts as not saved");
});

test("Middle Name and Middle Initial boxes take the worked-out middle, marked to check", async () => {
  const { by, value } = await fill(
    `<label for="mn">Middle Name</label><input id="mn"><label for="mi">Middle Initial</label><input id="mi">`,
    threeWords,
  );
  assert.equal(value("mn"), "Paul");
  assert.equal(value("mi"), "P");
  for (const id of ["mn", "mi"]) {
    assert.equal(by(id).status, "review");
    assert.match(by(id).reason, /full name: check it/);
  }
});

test("a saved middle name is filled as before, with nothing to check", async () => {
  const { by, value } = await fill(`<label for="mn">Middle Name</label><input id="mn">`, (data) => {
    data.profile.full_name = "Sam Paul Seeker";
    data.profile.middle_name = "Paul";
  });
  assert.equal(value("mn"), "Paul");
  assert.equal(by("mn").status, "filled");
});

test("a phone country code comes from the number when written with it, else from the country", () => {
  assert.deepEqual(dialCode("+1 (631) 555-0100", null), { code: "+1", from: "phone" });
  assert.deepEqual(dialCode("+44 20 7946 0958", "United States"), { code: "+44", from: "phone" }, "the number wins");
  assert.deepEqual(dialCode("+442079460958", null), { code: "+44", from: "phone" });
  assert.deepEqual(dialCode("0044 20 7946 0958", null), { code: "+44", from: "phone" });
  assert.deepEqual(dialCode("+421 2 1234 5678", null), { code: "+421", from: "phone" }, "a code not in the list, read off the number");
  assert.deepEqual(dialCode("631-555-0100", "United States"), { code: "+1", from: "country" });
  assert.deepEqual(dialCode("98765 43210", "India"), { code: "+91", from: "country" });
  assert.equal(dialCode("98765 43210", null), null, "a number without a code and no country says nothing");
  assert.equal(dialCode("98765 43210", "Atlantis"), null);
  assert.equal(dialCode("+999999", null), null, "an unknown code run into the number is not guessed");
});

test("the phone country code is a fact to check, and absent when nothing says it", () => {
  const f = buildFacts(sampleData());
  assert.equal(f.phone_country, "+1", "Stony Brook, NY is in the United States");
  assert.match(f.to_check.phone_country, /saved country \(United States\): check it/);

  const data = sampleData();
  data.profile.phone_number = "+44 20 7946 0958";
  assert.match(buildFacts(data).to_check.phone_country, /phone number: check it/);

  data.profile.phone_number = "631-555-0100";
  data.profile.location = "Remote";
  const none = buildFacts(data);
  assert.equal(none.phone_country, undefined);
  assert.equal(none.to_check, undefined);
});

test("a country code list picks the option showing the code, the saved country's when several share it", () => {
  const L = (labels) => labels.map((label) => ({ label }));
  const codes = L(["Select...", "Canada (+1)", "United States (+1)", "United Kingdom (+44)"]);
  assert.equal(choose("phone_country", "+1", codes, { country: "United States" }), 2);
  assert.equal(choose("phone_country", "+1", codes, { country: "Canada" }), 1);
  assert.equal(choose("phone_country", "+1", codes, {}), 2, "+1 with no country is the United States");
  assert.equal(choose("phone_country", "+44", codes, { country: "United States" }), 3, "the phone's code, not the home country");
  assert.equal(choose("phone_country", "+44", L(["+1", "+44", "+91"]), {}), 1);
  assert.equal(choose("phone_country", "+91", L(["US +1", "IN +91", "IE +353"]), {}), 1);
  assert.equal(choose("phone_country", "+1", L(["+1 United States", "+1-268 Antigua", "+44 UK"]), {}), 0);
  assert.equal(choose("phone_country", "+44", L(["United States", "United Kingdom", "India"]), {}), 1, "a list of countries alone");
  assert.equal(choose("phone_country", "+33", L(["United States (+1)", "India (+91)"]), {}), -1);
});

test("a separate country code box is filled and marked to check, never Needs you", async () => {
  const { by, value } = await fill(
    `<label for="cc">Country Code *</label>
     <select id="cc" required><option value="">Select...</option><option value="CA">Canada (+1)</option><option value="US">United States (+1)</option><option value="IN">India (+91)</option></select>
     <label for="dial">Phone country code</label><input id="dial">
     <label for="ph">Phone</label><input id="ph" type="tel">`,
  );
  assert.equal(value("cc"), "US");
  assert.equal(by("cc").status, "review");
  assert.match(by("cc").reason, /check it/);
  assert.equal(value("dial"), "+1");
  assert.equal(by("dial").status, "review");
  assert.equal(by("ph").status, "filled", "the phone itself is saved, so nothing to check");
});

test("with no code to work out, the country code box still waits for the applicant", async () => {
  const { by, value } = await fill(`<label for="dial">Country Code</label><input id="dial" required>`, (data) => {
    data.profile.location = "Remote";
  });
  assert.equal(value("dial"), "");
  assert.equal(by("dial").status, "needs");
});
