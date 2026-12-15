"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { load, sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");

const quick = { wait: (ms) => new Promise((r) => setTimeout(r, ms || 0)), getResume: async () => null };

function fields() {
  const doc = load("ashby-live.html", { url: "https://jobs.ashbyhq.com/ramp/1/application" }).window.document;
  return { doc, list: scan(doc) };
}

test("ashby: a hashed required class on the label marks the question required, even with no id on the input", () => {
  const { list } = fields();
  const by = (re) => list.find((d) => re.test(d.label));
  assert.equal(by(/^Where do you plan/).required, true);
  assert.equal(by(/^Name/).required, true);
  assert.equal(by(/^Phone/).required, false, "not-required and required-hint are not markers");
  assert.equal(by(/^Are you 18/).required, false);
});

test("ashby: a class on the form never makes a question required", () => {
  const { list } = fields();
  assert.equal(list.find((d) => /^Phone/.test(d.label)).required, false);
});

test("ashby: a yes/no group with a hidden checkbox is one question, and the checkbox is no field", () => {
  const { list } = fields();
  const groups = list.filter((d) => d.kind === "buttons");
  assert.equal(groups.length, 4);
  assert.equal(list.some((d) => d.kind === "checkbox" || d.kind === "checkboxes"), false);
  assert.deepEqual(groups.map((d) => d.required), [true, true, true, false]);
  assert.equal(groups[3].filled, true);
});

test("ashby: unanswered required years questions need you, work authorization is pressed once, a chosen answer is left alone", async () => {
  const { doc, list } = fields();
  const clicks = [];
  doc.querySelectorAll("button[data-option]").forEach((b) => b.addEventListener("click", () => clicks.push(b.closest(".ashby-application-form-field-entry").querySelector("label").textContent.slice(0, 12) + ":" + b.textContent)));
  const results = await fillAll(list, buildFacts(sampleData()), quick);
  const by = (re) => results.find((r) => re.test(r.d.label));
  assert.equal(by(/^Do you have a minimum of 7/).status, "needs");
  assert.equal(by(/^Do you have 5 years/).status, "needs");
  assert.equal(by(/^Are you legally/).status, "filled");
  assert.equal(by(/^Are you 18/).status, "kept");
  assert.deepEqual(clicks, ["Are you lega:Yes"]);
});

test("a required class marks only its own question when labels and boxes sit side by side", () => {
  const { JSDOM } = require("jsdom");
  const { document } = new JSDOM(`<form class="required"><label class="required">Name</label><input name="a"><label>Phone</label><input name="b"></form>`).window;
  assert.deepEqual(scan(document).map((d) => d.required), [true, false]);
});

test("a form's required class never reaches its questions, and a label tied to its box still counts in a flat form", () => {
  const { JSDOM } = require("jsdom");
  const { document } = new JSDOM(`<form class="required"><label for="a" class="required">Name</label><input id="a"><label for="b">Phone</label><input id="b"></form>
    <div class="field required"><label for="c">City</label><input id="c"></div>`).window;
  assert.deepEqual(scan(document).map((d) => d.required), [true, false, true]);
});
