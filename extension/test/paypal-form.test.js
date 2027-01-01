"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { match } = require("../src/content/matcher.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");
const { previewJob, systemOf } = require("../src/content/job.js");

const KIN = "Do you have a family relationship (including spouse, partner, parent, grandparent, child, sibling, in-law, aunt, uncle) or close personal relationship (close friendship or relationship) with ";
const BOARD = "Do you or your spouse have, or plan to have, a role on a board, advisory group, management team, or any business interest in a company or organization that competes, or could be perceived to compete, with PayPal?";
const EMPLOYEE = `${KIN}an employee of the PayPal group of companies?`;
const OFFICIAL = `${KIN}a Government Official?`;
const CURRENT = "Are you a current Government Official?A Government Official is an officer or employee of a Government at any level, or of any department, agency, or instrumentality of a Government.";
const REFERRAL = "To the best of your knowledge, are you a referral of a) an existing /potential known merchant, or b) an existing or potential Third Party, or c) a current government official?For purposes of this question, the below terms are defined as follows:1) Existing or Potential known merchant: A business or individual that integrates PayPal's payment infrastructure. A recruiting agency that may have contacted you is not applicable.3) Government Official: An officer or employee of a Government at any level. It also includes employees of State-Owned Entities.";
const TODAY = "I understand that a positive declaration does not mean that I would automatically be disqualified from being considered for employment but a false declaration may render me ineligible to be considered for employment with PayPal and/or its group of companies. Please enter today's date on your acknowledgement.";
const NDA = "Yes, I acknowledge and agree to abide by the terms of this Nondisclosure Agreement.";

const none = { relatives_at: [], relative_public_official: "no", referred_at: [], prior_government_work: "no", outside_work: "no" };
const answer = async (label, answers) => {
  const { document } = new JSDOM(`<form><label for="q">${label}*</label><select id="q" required><option value="">Select</option><option>Yes</option><option>No</option></select></form>`, { pretendToBeVisual: true }).window;
  const data = sampleData();
  Object.assign(data.answers, answers);
  const [r] = await fillAll(scan(document), buildFacts(data), { wait: () => Promise.resolve() });
  return [document.getElementById("q").value, r.status];
};

test("PayPal's conflict questions take the saved No", async () => {
  for (const label of [BOARD, EMPLOYEE, OFFICIAL, CURRENT, REFERRAL]) {
    const [value, status] = await answer(label, none);
    assert.equal(value, "No", label);
    assert.match(status, label === EMPLOYEE ? /filled|review/ : /review/, label);
    assert.deepEqual(await answer(label, { relatives_at: null, relative_public_official: null, referred_at: null, prior_government_work: null, outside_work: null }), ["", "needs"], label);
  }
});

test("a saved Yes never answers a question that asks something wider", async () => {
  const yes = { relatives_at: ["Initech"], relative_public_official: "yes", referred_at: ["PayPal"], prior_government_work: "yes", outside_work: "yes" };
  for (const label of [BOARD, EMPLOYEE, OFFICIAL, CURRENT, REFERRAL]) assert.deepEqual(await answer(label, yes), ["", "needs"], label);
});

test("the same questions are known in Eightfold's own lists", () => {
  for (const [label, key] of [[BOARD, "outside_work"], [EMPLOYEE, "relatives_at"], [OFFICIAL, "relative_public_official"], [CURRENT, "prior_government_work"], [REFERRAL, "referred_at"]]) {
    assert.equal(match({ kind: "combobox", label }).key, key, label);
  }
});

const picker = (reads) => {
  const { window } = new JSDOM(`<form><label id="l" for="d">${TODAY}*</label><input role="combobox" aria-haspopup="dialog" aria-labelledby="l" aria-required="true" id="d" placeholder="Select date" autocomplete="off"><div role="dialog"></div></form>`, { pretendToBeVisual: true });
  const { document } = window;
  const box = document.getElementById("d");
  const calendar = document.querySelector("[role='dialog']");
  box.addEventListener("input", () => {
    calendar.innerHTML = reads.test(box.value) ? '<table><tr><td role="gridcell" title="2027-01-14"><div role="button">14</div></td><td role="gridcell" title="2027-01-15"><div role="button">15</div></td></tr></table>' : "";
    for (const day of calendar.querySelectorAll("td")) day.addEventListener("click", () => (box.value = `picked ${day.title}`));
  });
  box.addEventListener("keydown", () => assert.fail("no key is pressed in a form's date box"));
  return document;
};

test("today's date is picked from a calendar box, with no key pressed", async () => {
  const facts = { ...buildFacts(sampleData()), today: "2027-01-15" };
  for (const reads of [/^\d\d [A-Z][a-z]{2} \d{4}$/, /^\d\d\/\d\d\/\d{4}$/]) {
    const document = picker(reads);
    const [r] = await fillAll(scan(document), facts, { wait: () => Promise.resolve() });
    assert.deepEqual([document.getElementById("d").value, r.status, r.key], ["picked 2027-01-15", "filled", "today"]);
  }
  const document = picker(/^never$/);
  const [r] = await fillAll(scan(document), facts, { wait: () => Promise.resolve() });
  assert.deepEqual([document.getElementById("d").value, r.status], ["", "needs"]);
});

test("a required nondisclosure box is ticked, and an optional or wider one is not", async () => {
  const tick = async (label, attrs = "required") => {
    const { document } = new JSDOM(`<form><input type="checkbox" id="c" ${attrs}><label for="c">${label}</label></form>`, { pretendToBeVisual: true }).window;
    await fillAll(scan(document), buildFacts(sampleData()), { wait: () => Promise.resolve() });
    return document.getElementById("c").checked;
  };
  assert.equal(await tick(NDA), true);
  assert.equal(await tick(NDA, ""), false);
  assert.equal(await tick("I agree to the non-disclosure and non-compete agreement"), false);
  assert.equal(await tick("I agree to the nondisclosure agreement and to binding arbitration"), false);
});

test("an Eightfold address is a job, with its title and company", () => {
  const url = "https://paypal.eightfold.ai/careers/apply?pid=274923558958";
  assert.equal(systemOf(url).name, "Eightfold");
  assert.deepEqual(previewJob(url, "Submit application for Software Engineer, iOS"), { company: "Paypal", title: "Software Engineer, iOS" });
});
