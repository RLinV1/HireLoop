"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { load, sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");
const panel = require("../src/content/panel.js");

test("the panel lists filled, needs-you and questions, and shows page text as text", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  doc.querySelector("label[for=phone]").innerHTML = '<img src=x onerror="window.pwned=1">Phone';
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  let drafted = null;
  const shadow = panel.render(doc, {
    results,
    job: { company: "Initech", title: "Backend Intern" },
    webUrl: "http://localhost:3000/profile",
    onDraft: async (r) => { drafted = r; return { answer: "At Acme I built a billing service.", missing: ["why Initech"], placeholders: [], uses_left: 9 }; },
    onInsert: () => {},
    onTrack: async () => "Tracked.",
  });
  const text = shadow.textContent;
  assert.match(text, /Filled \d+ · needs you \d+ · questions 1/);
  assert.match(text, /Why do you want to work at Initech\?/);
  assert.match(text, /This helper never submits/);
  assert.equal(shadow.querySelector("img"), null, "a label's markup is never rendered");
  assert.equal(dom.window.pwned, undefined);

  const draftButton = Array.from(shadow.querySelectorAll("button")).find((b) => b.textContent === "Draft answer");
  draftButton.click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(drafted.key, "question");
  const area = shadow.querySelector("textarea");
  assert.equal(area.value, "At Acme I built a billing service.");
  assert.match(shadow.textContent, /Not in your saved data: why Initech/);
  assert.equal(doc.getElementById("q_why").value, "", "a draft goes in only when the applicant inserts it");

  panel.remove(doc);
  assert.equal(doc.getElementById(panel.HOST_ID), null);
});

test("a second injection (the shortcut pressed again) redraws the panel it finds", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  const view = { results, job: { company: "Initech", title: "Backend Intern" }, onDraft: async () => ({}), onInsert: () => {}, onTrack: async () => "" };
  panel.render(doc, view);
  // Each injection runs panel.js again: a fresh module that never drew this host.
  const path = require.resolve("../src/content/panel.js");
  delete require.cache[path];
  const again = require("../src/content/panel.js");
  const shadow = again.render(doc, { ...view, results: [] });
  assert.match(shadow.textContent, /No form fields found on this page/);
  assert.equal(doc.querySelectorAll(`#${panel.HOST_ID}`).length, 1);
  again.remove(doc);
  assert.equal(doc.getElementById(panel.HOST_ID), null);
});

test("embedded form links are only real http(s) job-system addresses", () => {
  const { JSDOM } = require("jsdom");
  const dom = new JSDOM(`<body>
    <iframe src="https://job-boards.greenhouse.io/embed/job_app?for=initech"></iframe>
    <iframe src="javascript:alert(1)//greenhouse.io"></iframe>
    <iframe src="https://evil.example/?u=greenhouse.io"></iframe>
    <iframe src="https://greenhouse.io.evil.example/apply"></iframe>
    <iframe src="https://jobs.lever.co/acme/123/apply"></iframe>
  </body>`, { url: "https://careers.initech.example/" });
  const { embeddedForms } = require("../src/content/scan.js");
  assert.deepEqual(embeddedForms(dom.window.document), [
    "https://job-boards.greenhouse.io/embed/job_app?for=initech",
    "https://jobs.lever.co/acme/123/apply",
  ]);
});
