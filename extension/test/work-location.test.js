"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { load, sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { match } = require("../src/content/matcher.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");

globalThis.CSS = globalThis.CSS || { escape: (s) => String(s) };

const ASHBY = "Where do you plan on working from (for payroll tax purposes)?";
const quick = { wait: () => Promise.resolve() };
const facts = (work, home) => {
  const data = sampleData();
  data.profile.work_location = work;
  if (home !== undefined) data.profile.location = home;
  return buildFacts(data);
};

async function fill(html, saved) {
  const { document } = new JSDOM(`<form>${html}</form>`, { pretendToBeVisual: true }).window;
  const results = await fillAll(scan(document), saved, quick);
  return { value: (id) => document.getElementById(id).value, by: (id) => results.find((r) => r.d.el.id === id) };
}

const select = (label, options) =>
  `<label for="w">${label}</label><select id="w"><option value="">Select...</option>${options.map((o) => `<option>${o}</option>`).join("")}</select>`;

test("a question asking where the applicant will work from is their work location", () => {
  const d = (label, kind = "text") => ({ kind, label, aria: "", name: "", id: "", placeholder: "", autocomplete: "", automation: "" });
  for (const label of [
    ASHBY,
    "Where will you be working from?",
    "Where do you intend to work from?",
    "From where will you be working?",
    "What city and state will you be working from?",
    "Which location do you plan to work from?",
    "Please list the city and state you will be working from",
    "Intended work location",
  ]) {
    assert.equal(match(d(label)).key, "work_location", label);
    assert.equal(match(d(label, "select")).key, "work_location", label);
  }
  for (const label of [
    "Where do you currently live?",
    "Where are you located?",
    "Where do you work?",
    "Which office location do you plan to work from?",
    "What city do you prefer to work from?",
    "Where do you plan to work after graduation?",
    "Are you willing to work from the office(s) listed on the job description?",
    "Are you authorized to work in the location you will be working from?",
    "Work location",
  ]) assert.notEqual(match(d(label)).key, "work_location", label);
});

test("the saved work location fills it, and the home location still fills where they live", async () => {
  const { value, by } = await fill(
    `<label for="w">${ASHBY}</label><input id="w"><label for="h">Where do you currently live?</label><input id="h">`,
    facts("Austin, TX"),
  );
  assert.equal(value("w"), "Austin, TX");
  assert.equal(by("w").status, "filled");
  assert.equal(by("w").key, "work_location");
  assert.equal(value("h"), "Stony Brook, NY");
});

test("with no work location saved, the home location fills it, to check", async () => {
  const { value, by } = await fill(`<label for="w">${ASHBY}</label><input id="w">`, facts(null));
  assert.equal(value("w"), "Stony Brook, NY");
  assert.equal(by("w").status, "review");
  assert.match(by("w").reason, /home location.*check it/);
});

test("with neither saved, a required box waits for the applicant", async () => {
  const { value, by } = await fill(`<label for="w">${ASHBY}</label><input id="w" required>`, facts(null, null));
  assert.equal(value("w"), "");
  assert.equal(by("w").status, "needs");
});

test("a list is matched by the work location's own state and country, never the home's", async () => {
  const abroad = await fill(select(ASHBY, ["United States", "United Kingdom"]), facts("London, England, United Kingdom"));
  assert.equal(abroad.value("w"), "United Kingdom");
  const cities = await fill(select(ASHBY, ["New York, NY", "Austin, TX"]), facts("Austin, TX"));
  assert.equal(cities.value("w"), "Austin, TX");
  const unknown = await fill(select(ASHBY, ["United States", "Canada"]), facts("London"));
  assert.equal(unknown.value("w"), "", "a place with no country picks nothing from the home's");
  assert.notEqual(unknown.by("w").status, "filled");
});

test("ashby's live form gets the saved work location", async () => {
  const doc = load("ashby-live.html", { url: "https://jobs.ashbyhq.com/ramp/1/application" }).window.document;
  const list = scan(doc);
  const results = await fillAll(list, facts("Austin, TX"), quick);
  const r = results.find((x) => /^Where do you plan/.test(x.d.label));
  assert.equal(r.key, "work_location");
  assert.equal(r.d.el.value, "Austin, TX");
});
