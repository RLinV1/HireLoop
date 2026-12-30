"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { fillAll, countLeft } = require("../src/content/fill.js");
const { scan } = require("../src/content/scan.js");
const { buildFacts } = require("../src/content/profile.js");
const { sampleData } = require("./helpers.js");

const PROVIDING = "By providing your phone number, do you agree to receive text message updates about your application?";
const YES_NO = ["Yes", "No"];

function page(html) {
  const dom = new JSDOM(`<!doctype html><body><form>${html}</form></body>`, { url: "https://jobs.example.test/apply", pretendToBeVisual: true });
  if (!dom.window.CSS || !dom.window.CSS.escape) dom.window.CSS = { escape: (s) => String(s).replace(/["\\]/g, "\\$&") };
  globalThis.CSS = dom.window.CSS;
  return dom.window.document;
}

const list = (label, { options = YES_NO, required = "" } = {}) =>
  `<label for="q">${label}</label><select id="q" ${required}><option value="">Select</option>${options.map((o) => `<option>${o}</option>`).join("")}</select>`;
const box = (label, attrs = "") => `<label><input type="checkbox" id="q" ${attrs}> ${label}</label>`;

async function fill(html, saved, ctx = {}) {
  const doc = page(html);
  const data = sampleData();
  data.answers.text_messages = saved;
  const run = () => fillAll(scan(doc), buildFacts(data), { wait: () => Promise.resolve(), ...ctx });
  const results = await run();
  return { doc, q: doc.getElementById("q"), results, row: results[0], needs: countLeft(results, null).needs, run };
}

test("a Yes or No question about texts on the application gets the saved answer", async () => {
  for (const label of [
    PROVIDING,
    "Agreement to receive text message updates",
    "Do you consent to receiving SMS messages related to your job application? Message and data rates may apply. Reply STOP to opt out.",
    "May we text you about your application?",
    "Would you like to receive text updates on your application status? You can opt out at any time.",
    "SMS Consent",
  ]) {
    assert.equal((await fill(list(label), "yes")).q.value, "Yes", label);
    const no = await fill(list(label, { required: "required" }), "no");
    assert.equal(no.q.value, "No", label);
    assert.equal(no.needs, 0, label);
  }
});

test("answers worded as I agree and I do not agree, and radio buttons, are picked too", async () => {
  const words = { options: ["I agree", "I do not agree"] };
  assert.equal((await fill(list(PROVIDING, words), "yes")).q.value, "I agree");
  assert.equal((await fill(list(PROVIDING, words), "no")).q.value, "I do not agree");
  const radios = `<fieldset><legend>${PROVIDING}</legend>${YES_NO.map((o) => `<label><input type="radio" name="t" value="${o}"> ${o}</label>`).join("")}</fieldset>`;
  assert.equal((await fill(radios, "no")).doc.querySelector("input:checked").value, "No");
  assert.equal((await fill(radios, "yes")).doc.querySelector("input:checked").value, "Yes");
});

test("a list whose only answer is to agree is left alone after a saved No", async () => {
  const only = await fill(list(PROVIDING, { options: ["I agree"] }), "no");
  assert.deepEqual([only.q.value, only.needs], ["", 0]);
  const required = await fill(list(PROVIDING, { options: ["I agree"], required: "required" }), "no");
  assert.deepEqual([required.q.value, required.needs], ["", 1]);
});

test("a saved Yes ticks the box for texts, and shows it to check", async () => {
  for (const label of ["I agree to receive SMS updates", "Text me about my application", "I consent to receive text messages about my application"]) {
    const { q, row } = await fill(box(label), "yes");
    assert.equal(q.checked, true, label);
    assert.equal(row.status, "review", label);
    assert.equal(row.ticked, label);
  }
  assert.equal((await fill(box("I agree to receive SMS updates"), "yes", { tickAgreements: false })).q.checked, true);
});

test("a box the person unticked after a saved Yes stays unticked", async () => {
  const { q, run } = await fill(box("Text me about my application"), "yes");
  q.checked = false;
  await run();
  assert.equal(q.checked, false);
});

test("a saved No never ticks a box for texts, and only a required one is left to the person", async () => {
  for (const label of [
    "I agree to receive SMS messages about my application",
    "I agree to the privacy policy and to receive text messages about my application",
    "I agree to receive calls and text messages about my application",
  ]) {
    const optional = await fill(box(label), "no");
    assert.deepEqual([optional.q.checked, optional.needs], [false, 0], label);
    const required = await fill(box(label, "required"), "no");
    assert.deepEqual([required.q.checked, required.needs], [false, 1], label);
  }
  const bare = await fill(`<div><p>We may send you text messages about your application and its status.</p>${box("I agree")}</div>`, "no");
  assert.equal(bare.q.checked, false);
  const group = `<fieldset><legend>${PROVIDING}</legend><label><input type="checkbox" id="q"> I agree</label></fieldset>`;
  assert.equal((await fill(group, "no")).q.checked, false);
  assert.equal((await fill(group, "yes")).q.checked, true);
});

test("a box for texts the site ticked itself is the person's to untick after a saved No", async () => {
  const { q, needs, row } = await fill(box("I agree to receive SMS messages about my application", "checked"), "no");
  assert.deepEqual([q.checked, needs], [true, 1]);
  assert.match(row.reason, /untick/);
});

test("marketing and job alert texts are never agreed to, whatever is saved", async () => {
  for (const saved of ["yes", "no", null]) {
    for (const label of [
      "I agree to receive marketing text messages",
      "Do you agree to receive text messages about your application and promotions?",
      "Do you consent to receiving SMS job alerts?",
      "I agree to receive texts about my application and future opportunities",
    ]) {
      assert.notEqual((await fill(list(label, { required: "required" }), saved)).q.value, "Yes", `${label} ${saved}`);
      assert.equal((await fill(box(label, "required"), saved)).q.checked, false, `${label} ${saved}`);
    }
  }
  for (const label of ["I agree to receive text messages about new job openings", "I agree to receive texts with news and events"]) {
    assert.equal((await fill(box(label, "required"), "yes")).q.checked, false, label);
  }
});

test("a question that asks for more than texts, or refuses them, does not get the saved answer", async () => {
  for (const label of [
    "Do you agree to a background check and to receive text messages?",
    "Do you agree to our privacy policy and to receive text messages about your application?",
    "May we contact you by phone, email or text message about your application?",
    "Do you have experience with SMS platforms that send me messages?",
    "Are you able to receive text messages at this number?",
    "I do not agree to receive text messages about my application",
  ]) assert.equal((await fill(list(label), "no")).q.value, "", label);
  for (const label of [
    "I do not agree to receive text messages",
    "Check this box to opt out of text messages",
    "I agree to a background check and to receive text messages. Reply STOP to opt out.",
  ]) assert.equal((await fill(box(label, "required"), "yes")).q.checked, false, label);
});

test("with nothing saved, texts are handled as every other agreement", async () => {
  const asked = await fill(list(PROVIDING), null);
  assert.equal(asked.q.value, "Yes");
  assert.equal(asked.row.status, "review");
  assert.equal((await fill(box("I agree to receive SMS updates"), null)).q.checked, false);
  assert.equal((await fill(box("I agree to receive SMS messages about my application"), null)).q.checked, true);
  assert.equal((await fill(list("May we text you about your application?"), null)).q.value, "");
});

test("a saved No leaves other agreements as they were", async () => {
  assert.equal((await fill(box("I agree to the privacy policy", "required"), "no")).q.checked, true);
  assert.equal((await fill(list("I have read and understand and I agree to the above"), "no")).q.value, "Yes");
});

const rippling = ["Yes - I consent to receiving text messages", "No - I do not consent to receiving text messages"].map((words, i) =>
  `<div role="radio" tabindex="${-i}" aria-labelledby="sms-${i}" aria-checked="false"><div><input type="radio" name="sms_opt_in" value="${i === 0}" aria-hidden="true" tabindex="-1" style="display: none"></div><div id="sms-${i}"><p>${words}</p></div></div>`).join("");
const RIPPLING = `<div><p>Check <strong>Yes</strong> or <strong>No</strong> to indicate your agreement to receive text message updates from Loop regarding your job application. Frequency may vary. Message and data rates may apply. Reply HELP for assistance. Reply STOP to opt out of future messaging.</p><div><div role="radiogroup">${rippling}</div></div></div>`;

test("Rippling's drawn radio buttons, whose real inputs are hidden and unlabelled, get the saved answer", async () => {
  for (const [saved, value] of [["no", "false"], ["yes", "true"]]) {
    const { doc, row } = await fill(RIPPLING, saved);
    assert.equal(doc.querySelector("input:checked")?.value, value, saved);
    assert.match(row.value, saved === "no" ? /^No - I do not consent/ : /^Yes - I consent/);
  }
});

test("a drawn radio button the page hides is not a question", async () => {
  assert.deepEqual((await fill(`<div style="display: none">${RIPPLING}</div>`, "no")).results, []);
});
