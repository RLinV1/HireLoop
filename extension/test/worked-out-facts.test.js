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
  assert.equal(none.to_check.phone_country, undefined);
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

const list = (id, label, options) => `<label for="${id}">${label}*</label><select id="${id}" required><option value="">Select</option>${options.map((o) => `<option>${o}</option>`).join("")}</select>`;
const GROUPS = ["American Indian or Alaska Native (Not Hispanic/Latino)", "Asian (Not Hispanic/Latino)", "Hispanic or Latino", "I do not wish to self-identify", "White (Not Hispanic/Latino)"];
const ETHNIC = "Please indicate the ethnic group with which you identify. This information is voluntary";

test("an ethnic group question gets the saved race, or the saved refusal", async () => {
  const named = await fill(list("e", ETHNIC, GROUPS));
  assert.equal(named.value("e"), "Asian (Not Hispanic/Latino)");
  const refused = await fill(list("e", ETHNIC, GROUPS), (data) => { data.answers.race = "declined"; });
  assert.equal(refused.value("e"), "I do not wish to self-identify");
});

const NEEDS = "I request a reasonable accommodation during the hiring process for this application.";
const DETAILS = "Please list the details of your request. If no disability or religious accommodation is required, please type N/A.";

test("someone with no disability asks for no accommodation, marked to check", async () => {
  const html = `${list("a", NEEDS, ["Yes", "No"])}<label for="d">${DETAILS}*</label><textarea id="d" required></textarea>`;
  const none = await fill(html);
  assert.equal(none.value("a"), "No");
  assert.equal(none.value("d"), "N/A");
  assert.deepEqual([none.by("a").status, none.by("d").status], ["review", "review"]);
  for (const answer of ["yes", "declined", null]) {
    const some = await fill(html, (data) => { data.answers.disability_status = answer; });
    assert.deepEqual([some.value("a"), some.value("d")], ["", ""], String(answer));
  }
  const able = await fill(list("a", "Can you perform the essential functions of this job with or without reasonable accommodation?", ["Yes", "No"]));
  assert.equal(able.value("a"), "");
});

const AREAS = ["New York City metropolitan area", "Atlanta metropolitan area", "Other US city (specify below)", "Outside of the US"];
test("New York picks the New York City metropolitan area", async () => {
  const at = async (location) => {
    const r = await fill(list("w", "Where are you based?", AREAS), (data) => { data.profile.location = location; });
    return [r.value("w"), r.by("w").status];
  };
  assert.deepEqual(await at("New York, NY"), [AREAS[0], "filled"]);
  assert.deepEqual(await at("Brooklyn, NY"), [AREAS[0], "filled"]);
  assert.deepEqual(await at("Stony Brook, NY"), [AREAS[0], "review"]);
  assert.deepEqual(await at("Atlanta, GA"), [AREAS[1], "filled"]);
  assert.equal((await at("Buffalo, NY"))[0], "");
  assert.equal((await at("Chicago, IL"))[0], "");
});

const WORKED = "Have you ever worked for Cerity Partners or any of the merged firms?";
const radios = (label) => `<fieldset><legend>${label}*</legend><label><input type="radio" name="p" id="y" required> Yes</label><label><input type="radio" name="p" id="n"> No</label></fieldset>`;
async function worked(label, never = true, edit = () => {}) {
  const { document } = new JSDOM(`<form>${radios(label)}</form>`, { pretendToBeVisual: true }).window;
  const data = sampleData();
  edit(data);
  const [r] = await fillAll(scan(document), { ...buildFacts(data), never_worked_here: never }, { wait: () => Promise.resolve() });
  return [document.getElementById("y").checked, document.getElementById("n").checked, r.status];
}

test("a saved answer for one site wins over the choice an older panel kept", () => {
  const { doesForSite } = require("../src/content/profile.js");
  const does = (saved, kept) => doesForSite({ answers: { workday_fill_skills: saved } }, "workday_fill_skills", kept);
  assert.deepEqual([does(null, true), does(null, undefined), does(null, false)], [true, true, false]);
  assert.deepEqual([does("yes", false), does("no", true)], [true, false]);
  assert.equal(doesForSite({}, "workday_fill_skills", true), true);
});

test("worked here before is No only when the setting says so and no saved job is there", async () => {
  assert.deepEqual(await worked(WORKED), [false, true, "review"]);
  assert.deepEqual(await worked("Have you previously worked for Initech?"), [false, true, "review"]);
  assert.deepEqual(await worked("Are you a current or former employee of Initech?"), [false, true, "review"]);
  assert.deepEqual(await worked(WORKED, false), [false, false, "needs"]);
  assert.deepEqual(await worked("Have you ever worked for Acme or its subsidiaries?"), [false, false, "needs"]);
  assert.deepEqual(await worked("Have you ever worked with Java?"), [false, false, "needs"]);
  assert.deepEqual(await worked("Have you ever worked for a government agency?"), [false, false, "needs"]);
  assert.deepEqual(await worked("Do you have a relative who has worked for Initech?"), [false, false, "needs"]);
});

test("worked here before with no saved Yes is listed as needing the person, required or not", async () => {
  const ask = async (label, facts, required = true) => {
    const { document } = new JSDOM(`<form>${required ? radios(label) : radios(label).replace("*", "").replace(" required", "")}</form>`, { pretendToBeVisual: true }).window;
    const [r] = await fillAll(scan(document), { ...buildFacts(sampleData()), ...facts }, { wait: () => Promise.resolve() });
    return [document.querySelectorAll(":checked").length, r.status, r.key, r.reason];
  };
  const needs = [0, "needs", "worked_here", "Needs your input: answer it here, or set your answer in HireLoop"];
  const ORG = "Have you previously worked for this organization? If Yes, please answer the questions below. If No, please continue to the next page.";
  const TEMP = "Have you previously done work for Initech, its subsidiaries, or affiliates , or prior banks acquired by Initech as an independent contractor or temporary worker (i.e. through an agency)?";
  for (const label of [ORG, TEMP]) {
    assert.deepEqual(await ask(label, { never_worked_here: false }), needs);
    assert.deepEqual(await ask(label, { never_worked_here: false }, false), needs);
    assert.deepEqual(await ask(label, { never_worked_here: true }), [1, "review", "worked_here", "Answered No, as set in HireLoop: change it if you have worked here"]);
    assert.deepEqual(await ask(label, {}), [0, "needs", null, "Required, and not in your saved data"]);
  }
});

test("worked here before is read in the many ways sites ask it", async () => {
  const AAA = "Have you previously been employed with the Automobile Club of Southern California, AAA East Central, ACSC Management Services, Auto Club Enterprises, AAA Texas, AAA New Mexico, AAA Hawaii, AAA Northern New England, AAA Alabama, Automobile Club of Missouri, AAA Tidewater, or any company affiliated with AAA including Pleasant Holidays and W Insurance Company? All rehires are subject to independent review by Human Resources.";
  for (const label of [
    AAA,
    "Have you ever been employed with Initech?",
    "Have you ever been employed by any of our companies?",
    "Have you ever been an employee with Initech?",
    "Have you worked here before?",
    "Have you ever worked with us before?",
    "Have you previously held a position at Initech?",
    "Have you ever been hired by Initech?",
    "Are you a former Initech employee?",
    "Are you a current or former Initech Group employee or contractor?",
    "Do you currently or have you ever worked for Initech?",
    "Have you, at any time, previously worked for Initech?",
    "Were you previously employed with Initech or its affiliates?",
    "Have you been employed by Initech in the past?",
    "Have you ever been employed full-time at Initech or its subsidiaries?",
    "2.2 Have you previously been an employee of Initech? Candidates who knowingly falsify this field will be removed from consideration.",
    "Have you ever been employed or appointed by Initech as a Full-Time employee, contractor, or intern?",
    "Are you currently an Initech contractor, or have you ever been employed at Initech?",
    "Have you worked for Initech previously?",
    "Are you now, or have you ever been, an employee of Initech or any of its family of brands?",
    "Have you previously been employed by any of our Initech Group companies such as: Range or Ensemble?",
  ]) assert.deepEqual(await worked(label), [false, true, "review"], label);
  for (const label of [
    "Have you ever worked with Python?",
    "Have you ever worked with a remote team?",
    "Have you ever been employed with a competitor?",
    "Have you ever been employed with any government agency?",
    "Have you ever worked for any of the following firms: Deloitte, KPMG?",
    "Are you a former federal employee?",
    "Are you a former employee of a competitor?",
    "Have you ever been employed with Acme?",
    "Do you have a relative who is a former Initech employee?",
    "Have you ever held a position of leadership?",
    "Have you ever applied and/or worked for Initech?",
    "Have you or a family member ever worked for Initech?",
    "Do you now or have you previously worked for an Initech client?",
    "Have you ever worked at least 20 hours a week during school?",
    "Are you currently employed by Initech?",
    "Have you previously applied to Initech?",
    "Have you ever been employed under another name?",
  ]) assert.deepEqual(await worked(label), [false, false, "needs"], label);
});

test("one named entity of the company is the company", async () => {
  assert.deepEqual(await worked("Have you ever been employed at a Ryan entity?"), [false, true, "review"]);
  assert.deepEqual(await worked("Have you ever worked for an Initech Group affiliate?"), [false, true, "review"]);
  assert.deepEqual(await worked("Have you ever been employed at an Acme entity?"), [false, false, "needs"]);
  assert.deepEqual(await worked("Have you ever been employed at a government entity?"), [false, false, "needs"]);
  assert.deepEqual(await worked("Have you ever been employed at a Federal entity?"), [false, false, "needs"]);
});

test("applied here before is No only with the saved No and a tracker that holds no application there", async () => {
  const ask = async (label, facts = {}) => {
    const { document } = new JSDOM(`<form>${radios(label)}</form>`, { pretendToBeVisual: true }).window;
    const [r] = await fillAll(scan(document), { ...buildFacts(sampleData()), never_worked_here: true, applied_companies: ["Globex"], form_company: "Ryan", ...facts }, { wait: () => Promise.resolve() });
    return [document.querySelectorAll(":checked").length, r.status, r.key];
  };
  for (const label of [
    "Have you ever applied for a position at a Ryan entity?",
    "Have you previously applied to Ryan?",
    "Have you applied for a job with us before?",
    "Have you ever applied for employment here?",
    "Have you applied for a role at Ryan, LLC in the past?",
  ]) {
    assert.deepEqual(await ask(label), [1, "review", "applied_here"], label);
    assert.deepEqual(await ask(label, { applied_companies: ["Ryan LLC"] }), [0, "needs", "applied_here"], label);
    assert.deepEqual(await ask(label, { applied_companies: undefined }), [0, "needs", null], label);
    assert.deepEqual(await ask(label, { form_company: "" }).then((r) => r[0]), 0, label);
    assert.deepEqual(await ask(label, { never_worked_here: false }).then((r) => r[0]), 0, label);
  }
  for (const label of [
    "Have you ever applied for a security clearance?",
    "Have you ever applied for a visa to the United States?",
    "Have you ever applied for a position at Globex?",
    "Have you ever applied or interviewed at Ryan?",
    "Have you ever applied for a patent?",
    "Have you already applied for a position with another company?",
    "Have you never applied for a position at Ryan?",
    "Has a family member ever applied for a position at Ryan?",
  ]) assert.equal((await ask(label))[0], 0, label);
});

test("Workday's own previous worker field is worked here before, whatever the company writes there", async () => {
  const run = async (legend, never = true, edit = () => {}) => {
    const html = `<form><div data-automation-id="formField-candidateIsPreviousWorker"><fieldset><legend>${legend}*</legend>${["true", "false"].map((v) => `<div><input type="radio" name="candidateIsPreviousWorker" id="${v}" value="${v}" required><label for="${v}">${v === "true" ? "Yes" : "No"}</label></div>`).join("")}</fieldset></div></form>`;
    const { document } = new JSDOM(html, { pretendToBeVisual: true }).window;
    const data = sampleData();
    edit(data);
    const [r] = await fillAll(scan(document), { ...buildFacts(data), never_worked_here: never }, { wait: () => Promise.resolve() });
    return [document.getElementById("true").checked, document.getElementById("false").checked, r.status];
  };
  for (const legend of ["Rehire status", "Prior association with any of the listed companies, or their email address", "¿Ha trabajado en Initech?"]) {
    assert.deepEqual(await run(legend), [false, true, "review"], legend);
    assert.deepEqual(await run(legend, false), [false, false, "needs"], legend);
  }
  assert.deepEqual(await run("Have you worked for Acme or its partners?"), [false, false, "needs"]);
});

test("a question about an employee ID the company gave you is worked here before, in buttons and lists", async () => {
  const CISCO = "Have you ever been issued a Cisco Employee ID or Cisco email address? This includes individuals who were Interns, Co-Ops, Temporary, and Contractors at Cisco.";
  const pick = async (label, facts) => {
    const { document } = new JSDOM(`<form>${list("q", label, ["Yes", "No"])}</form>`, { pretendToBeVisual: true }).window;
    const [r] = await fillAll(scan(document), { ...buildFacts(sampleData()), ...facts }, { wait: () => Promise.resolve() });
    const box = document.getElementById("q");
    return [box.selectedOptions[0].textContent, r.status, r.key];
  };
  assert.deepEqual(await worked(CISCO), [false, true, "review"]);
  assert.deepEqual(await pick(CISCO, { never_worked_here: true }), ["No", "review", "worked_here"]);
  assert.equal((await pick(CISCO, { never_worked_here: false }))[1], "needs");
  assert.equal((await pick(CISCO, { never_worked_here: true, past_employers: ["Cisco"] }))[1], "needs");
  assert.deepEqual(await worked("Have you ever been issued a government employee ID?"), [false, false, "needs"]);
  assert.deepEqual(await worked("Have you ever been issued a driver license number?"), [false, false, "needs"]);
});

test("a field the person answered turns green, at once and on the next Fill", async () => {
  const fills = require("../src/content/fill.js");
  const { window } = new JSDOM(`<form>${list("q", "Which office is closest to you?", ["Reno", "Provo"])}<label for="b">Badge number*</label><input id="b" required></form>`, { pretendToBeVisual: true });
  const { document } = window;
  const mark = (id) => document.getElementById(id).getAttribute("data-jfh");
  const run = () => fillAll(scan(document), {}, { wait: () => Promise.resolve() });
  const results = await run();
  assert.deepEqual([mark("q"), mark("b")], ["needs", "needs"]);
  document.getElementById("q").value = "Reno";
  const turned = fills.answered(results);
  assert.deepEqual(turned.map((r) => r.d.el.id), ["q"]);
  assert.deepEqual([mark("q"), mark("b")], ["filled", "needs"]);
  assert.equal(results[0].status, "kept");
  document.getElementById("b").value = "77";
  await run();
  assert.equal(mark("b"), "filled");
});

test("an answer turns its field green while the person is still on the page", async () => {
  const { fillAll: all, watchAnswers } = require("../src/content/fill.js");
  const { window } = new JSDOM(`<form><label for="b">Badge number*</label><input id="b" required></form>`, { pretendToBeVisual: true });
  const box = window.document.getElementById("b");
  const results = await all(scan(window.document), {}, { wait: () => Promise.resolve() });
  let told = 0;
  const stop = watchAnswers(window.document, results, () => told++, { delay: 0, trusted: () => true });
  const leave = async () => { box.dispatchEvent(new window.Event("focusout", { bubbles: true })); await new Promise((r) => setTimeout(r, 5)); };
  await leave();
  assert.deepEqual([box.getAttribute("data-jfh"), told], ["needs", 0]);
  box.value = "77";
  await leave();
  assert.deepEqual([box.getAttribute("data-jfh"), told], ["filled", 1]);
  stop();
});
