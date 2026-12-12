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

test("a new review preserves the other form's draft and routes field jumps by index", async () => {
  const doc = load("greenhouse-like.html").window.document;
  const first = doc.createElement("div");
  const second = doc.createElement("div");
  doc.body.append(first, second);
  let shown;
  const shadow = panel.render(doc, {
    results: [{ d: { label: "Why here?", kind: "textarea", index: 3 }, status: "question" }],
    onDraft: async () => ({ answer: "Draft", uses_left: 9 }),
    onShow: (index) => { shown = index; },
  }, first);
  Array.from(shadow.querySelectorAll("button")).find((b) => b.textContent === "Draft answer").click();
  await new Promise((resolve) => setTimeout(resolve, 0));
  shadow.querySelector("textarea").value = "My edit";
  panel.render(doc, { results: [] }, second);
  assert.equal(shadow.host.isConnected, true);
  assert.equal(shadow.querySelector("textarea").value, "My edit");
  shadow.querySelector(".label").click();
  assert.equal(shown, 3);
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

test("Ask Claude sends the written questions and shows Claude's answers to insert", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  let sent = null;
  let polls = 0;
  let cancelled = null;
  const inserted = [];
  const shadow = panel.render(doc, {
    results,
    job: { company: "Initech", title: "Backend Intern" },
    onDraft: async () => ({}),
    onInsert: (r, value) => inserted.push([r.d.el.id, value]),
    onTrack: async () => "",
    onAskClaude: async (req) => { sent = req; return { id: "11111111-2222-3333-4444-555555555555" }; },
    onClaudeAnswers: async () => {
      polls += 1;
      return { answers: { q1: "I want to build payments at Initech." }, cover_letter: "Dear Initech,", done: true };
    },
    onCancelClaude: async (id) => { cancelled = id; },
  });
  const button = (label) => Array.from(shadow.querySelectorAll("button")).find((b) => b.textContent === label);
  shadow.querySelector('input[type="checkbox"]').checked = true;
  button("Ask Claude").click();
  await new Promise((r) => setTimeout(r, 10));

  assert.equal(sent.coverLetter, true);
  assert.deepEqual(sent.questions.map((q) => q.id), ["q1"]);
  assert.equal(sent.questions[0].r.d.el.id, "q_why");
  assert.equal(polls, 1);
  const areas = shadow.querySelectorAll("textarea");
  assert.equal(areas[0].value, "I want to build payments at Initech.");
  assert.equal(areas[1].value, "Dear Initech,");
  assert.match(shadow.textContent, /Claude answered 1 of 1 question/);
  assert.equal(doc.getElementById("q_why").value, "", "Claude's answer goes in only when the applicant inserts it");
  button("Insert into form").click();
  assert.deepEqual(inserted, [["q_why", "I want to build payments at Initech."]]);
  assert.equal(cancelled, null);
  panel.remove(doc);
});

test("the panel offers no Ask Claude box without the Claude hooks", async () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  const shadow = panel.render(doc, { results, onDraft: async () => ({}), onInsert: () => {}, onTrack: async () => "" });
  assert.equal(Array.from(shadow.querySelectorAll("button")).some((b) => b.textContent === "Ask Claude"), false);
  panel.remove(doc);
});

test("an optional blank field with no name at all is not listed", () => {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const results = [
    { d: { label: "", aria: "", placeholder: "", name: "", el: null }, key: null, status: "unmatched" },
    { d: { label: "Website", el: null }, key: null, status: "unmatched" },
  ];
  const shadow = panel.render(doc, { results });
  const text = shadow.textContent;
  assert.match(text, /Optional fields left blank \(1\)/);
  assert.match(text, /Website/);
  assert.doesNotMatch(text, /Unlabelled field/);
  panel.remove(doc);
});
