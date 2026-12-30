"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");

const RACES = {
  white: "White / Caucasian",
  black_african_american: "Black or African American",
  asian: "Asian",
  native_hawaiian_pacific_islander: "Native Hawaiian or other Pacific Islander",
  american_indian_alaska_native: "Indigenous Peoples, First Nations, Native American, or Alaska Native",
};
const HISPANIC = "Hispanic, Latino, or Spanish origin";
const OPTIONS = [...Object.values(RACES), HISPANIC, "Middle Eastern or North African", "Some other race, ethnicity, or origin"];
const HINT = "Select all that apply";
const boxes = (required) => `<ul>${OPTIONS.map((o, i) => `<li><label><input type="checkbox" name="q${required ? "" : i}" value="${o}"${required && !i ? " required" : ""}>${o}</label></li>`).join("")}</ul>`;
const LAYOUTS = {
  "hint beside the question": (b) => `<div><p>I identify my ethnicity as</p><p>${HINT}</p><fieldset>${b}</fieldset></div>`,
  "hint in the boxes' wrapper": (b) => `<div><p>I identify my ethnicity as</p><div><p>${HINT}</p><fieldset>${b}</fieldset></div></div>`,
  "hint as the legend": (b) => `<div><h4>I identify my ethnicity as</h4><fieldset><legend>(${HINT})</legend>${b}</fieldset></div>`,
  "hint in the fieldset": (b) => `<div><h4>I identify my ethnicity as</h4><fieldset><p>${HINT}.</p>${b}</fieldset></div>`,
  "hint as the group's name": (b) => `<div><h4>I identify my ethnicity as</h4><div role="group" aria-label="Please check all that apply">${b}</div></div>`,
};

async function fill(html, race, hispanic) {
  const { document } = new JSDOM(`<form><label>Pet's name <input name="pet"></label>${html}</form>`, { pretendToBeVisual: true }).window;
  globalThis.CSS = { escape: String };
  const data = sampleData();
  Object.assign(data.answers, { race, hispanic_latino: hispanic });
  const results = await fillAll(scan(document), buildFacts(data), { wait: async () => {}, getResume: async () => null });
  const ticked = Array.from(document.querySelectorAll("input:checked")).map((e) => e.value);
  return { document, result: results.find((r) => r.d.kind === "checkboxes"), ticked };
}

for (const [name, layout] of Object.entries(LAYOUTS)) {
  test(`ethnicity boxes, ${name}: every saved race is ticked`, async () => {
    for (const [race, label] of Object.entries(RACES)) {
      const { result, ticked } = await fill(layout(boxes()), race, "no");
      assert.match(result.d.label, /ethnicity/);
      assert.deepEqual(ticked, [label]);
    }
    assert.deepEqual((await fill(layout(boxes()), "white", "yes")).ticked, [RACES.white, HISPANIC]);
  });
}

test("a declined answer with no such option leaves an optional question blank and unmarked", async () => {
  const { document, result, ticked } = await fill(LAYOUTS["hint beside the question"](boxes()), "declined", "declined");
  assert.equal(result.status, "unmatched");
  assert.deepEqual(ticked, []);
  assert.equal(document.querySelector("[data-jfh='needs']"), null);
});

test("a declined answer with no such option still needs the user when the question is required", async () => {
  const { result, ticked } = await fill(LAYOUTS["hint beside the question"](boxes(true)), "declined", "declined");
  assert.equal(result.status, "needs");
  assert.deepEqual(ticked, []);
});

test("two or more races with no such option is left to the user, never guessed", async () => {
  const { result, ticked } = await fill(LAYOUTS["hint beside the question"](boxes()), "two_or_more", "no");
  assert.equal(result.status, "needs");
  assert.deepEqual(ticked, []);
});

test("a hint with no question above it stays the label, and never takes the field before it", async () => {
  const { result, ticked } = await fill(`<div><fieldset><legend>${HINT}</legend>${boxes()}</fieldset></div>`, "asian", "no");
  assert.equal(result.d.label, HINT);
  assert.deepEqual(ticked, []);
});
