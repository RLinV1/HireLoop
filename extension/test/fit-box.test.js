"use strict";

// A box's own size: a middle initial gets one letter, and a maxlength gets a
// shorter form of the same fact or nothing (2026-12-24).
const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");
const { textFor } = require("../src/content/options.js");

globalThis.CSS = globalThis.CSS || { escape: (s) => String(s) };

async function fill(html, edit = () => {}) {
  const { document } = new JSDOM(`<form>${html}</form>`, { pretendToBeVisual: true }).window;
  const data = sampleData();
  edit(data);
  const results = await fillAll(scan(document), buildFacts(data), { wait: () => Promise.resolve() });
  const by = (id) => results.find((r) => r.d.el.id === id);
  return { document, by, value: (id) => document.getElementById(id).value };
}

test("a middle initial box gets one capital letter, a middle name box the whole name", async () => {
  const { value, by } = await fill(
    `<label for="mi">Middle Initial</label><input id="mi"><label for="mn">Middle name</label><input id="mn">
     <label for="m2">Middle</label><input id="m2" name="middle_name" maxlength="1">`,
    (data) => { data.profile.middle_name = "alex"; },
  );
  assert.equal(value("mi"), "A");
  assert.equal(by("mi").status, "filled");
  assert.equal(value("mn"), "alex");
  assert.equal(value("m2"), "A", "a one-letter box takes the initial even when its label says name");
});

test("a box with a maxlength gets a shorter form of the same fact, or is left for the applicant", async () => {
  const { value, by } = await fill(
    `<label for="p">Phone</label><input id="p" maxlength="10">
     <label for="z">ZIP code</label><input id="z" maxlength="5">
     <label for="l">LinkedIn</label><input id="l" maxlength="52">
     <label for="c">City</label><input id="c" maxlength="4">
     <label for="e">Email</label><input id="e" type="email">`,
    (data) => { data.answers.postal_code = "11790-1234"; },
  );
  assert.equal(value("p"), "6315550100", "the phone's digits fit");
  assert.equal(value("z"), "11790", "a ZIP+4 drops its +4");
  assert.equal(value("l"), "linkedin.com/in/sam-seeker-made-up-test-applicant");
  assert.equal(value("c"), "", "no shorter form of the city: nothing typed");
  assert.equal(by("c").status, "needs");
  assert.equal(value("e"), "sam@example.com", "a box with no maxlength gets the whole fact");
});

test("a phone with its country code drops the 1 to fit a ten digit box", () => {
  const el = { maxLength: 10 };
  assert.equal(textFor("phone", { phone: "+1 (631) 555-0100" }, { el, label: "Phone" }), "6315550100");
  assert.equal(textFor("phone", { phone: "+44 20 7946 0958" }, { el, label: "Phone" }), null, "another country's number is never cut");
  assert.equal(textFor("phone", { phone: "631-555-0100" }, { el: { maxLength: -1 }, label: "Phone" }), "631-555-0100");
  assert.equal(textFor("middle_name", { middle_name: "  " }, { el: {}, label: "Middle initial" }), null);
});
