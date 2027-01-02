"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { worker } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAnswer } = require("../src/content/fill.js");
const qb = require("../src/content/question-button.js");

const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const LOCAL = { writer: "local", local: true, claude: false, drafts_left: 20, auto: true };
const CLAUDE = { writer: "claude", local: false, claude: true, drafts_left: 0, auto: true };
const WAITING = /Answer my HireLoop questions/;

async function draw(extra = {}) {
  const dom = new JSDOM(`<form>${[1, 2, 3].map((n) => `<label for="q${n}">Why number ${n}?</label><textarea id="q${n}"></textarea>`).join("")}</form>`, { pretendToBeVisual: true });
  const doc = dom.window.document;
  const results = scan(doc).map((d) => ({ d, status: "question" }));
  const calls = { drafts: [], ask: [], cancel: [] };
  const hooks = {
    aiStatus: async () => LOCAL,
    draft: async (r) => { calls.drafts.push(r.d.el.id); return { answer: `Answer to ${r.d.el.id}.` }; },
    askClaude: async (req) => { calls.ask.push(req); return { id: "req-1" }; },
    answers: async () => ({ answers: {}, done: false }),
    cancel: async (id) => { calls.cancel.push(id); },
    fillAnswer,
    pollMs: 5,
    trusted: () => true,
    ...extra,
  };
  const shadow = qb.show(doc, results, hooks);
  const box = (n) => doc.getElementById(`q${n}`);
  const notes = () => [...shadow.querySelectorAll("[role=status]")].map((n) => n.textContent);
  return { dom, doc, results, calls, shadow, box, notes, buttons: [...shadow.querySelectorAll("button")] };
}

test("a fill drafts every empty written question, one after another", async () => {
  let running = 0;
  let most = 0;
  const f = await draw({
    draft: async (r) => {
      most = Math.max(most, ++running);
      await tick(5);
      running--;
      return { answer: `Answer to ${r.d.el.id}.` };
    },
  });
  f.box(2).value = "Mine.";
  await qb.answerAll();
  assert.deepEqual([1, 2, 3].map((n) => f.box(n).value), ["Answer to q1.", "Mine.", "Answer to q3."]);
  assert.equal(most, 1);
  assert.match(f.notes()[0], /Read it before you submit/);
  qb.remove();
});

test("with the setting off nothing is drafted until a press", async () => {
  const f = await draw({ aiStatus: async () => ({ ...LOCAL, auto: false }) });
  await qb.answerAll();
  assert.deepEqual(f.calls.drafts, []);
  f.shadow.querySelector("button").click();
  await tick();
  assert.equal(f.box(1).value, "Answer to q1.");
  assert.equal(f.box(2).value, "");
  qb.remove();
});

test("with no writer it says nothing, and with no drafts left it says so once", async () => {
  const none = await draw({ aiStatus: async () => ({ ...LOCAL, local: false }) });
  await qb.answerAll();
  assert.deepEqual(none.notes(), ["", "", ""]);
  const spent = await draw({ aiStatus: async () => ({ ...LOCAL, drafts_left: 0 }) });
  await qb.answerAll();
  assert.match(spent.notes()[0], /No drafts left today/);
  assert.deepEqual(spent.notes().slice(1), ["", ""]);
  assert.deepEqual(spent.calls.drafts, []);
  qb.remove();
});

test("a draft that fails stops the rest and leaves the reason under its box", async () => {
  let asked = 0;
  const f = await draw({ draft: async () => { asked++; throw new Error("The model stopped."); } });
  await qb.answerAll();
  assert.equal(asked, 1);
  assert.deepEqual(f.notes(), ["The model stopped.", "", ""]);
  qb.remove();
});

test("closing the review stops the drafts still to come", async () => {
  const f = await draw({ draft: async (r) => { f.calls.drafts.push(r.d.el.id); qb.remove(); return { answer: "Late." }; } });
  await qb.answerAll();
  assert.deepEqual(f.calls.drafts, ["q1"]);
  assert.equal(f.box(1).value, "");
});

test("Claude gets every empty question in one request, and each answer is typed as it is saved", async () => {
  let state = { answers: {}, done: false };
  const f = await draw({ aiStatus: async () => CLAUDE, answers: async () => state });
  f.box(2).value = "Mine.";
  await qb.answerAll();
  assert.equal(f.calls.ask.length, 1);
  assert.deepEqual(f.calls.ask[0].questions.map((q) => [q.id, q.r.d.el.id]), [["q1", "q1"], ["q2", "q3"]]);
  assert.match(f.notes()[0], WAITING);
  assert.equal(f.notes()[1], "");
  state = { answers: { q2: "Third." }, done: false };
  await tick(30);
  assert.deepEqual([1, 2, 3].map((n) => f.box(n).value), ["", "Mine.", "Third."]);
  assert.match(f.notes()[0], WAITING);
  state = { answers: { q1: "First.", q2: "Changed." }, done: true };
  await tick(30);
  assert.deepEqual([1, 2, 3].map((n) => f.box(n).value), ["First.", "Mine.", "Third."]);
  assert.deepEqual(f.calls.cancel, []);
  qb.remove();
});

test("Claude finishing early says so on the questions it left", async () => {
  const f = await draw({ aiStatus: async () => CLAUDE, answers: async () => ({ answers: { q1: "First." }, done: true }) });
  await qb.answerAll();
  await tick(30);
  assert.equal(f.box(1).value, "First.");
  assert.match(f.notes()[1], /finished without answering/);
  qb.remove();
});

test("Stop waiting on one question ends the form's request once", async () => {
  const f = await draw({ aiStatus: async () => CLAUDE });
  await qb.answerAll();
  f.shadow.querySelector("button").click();
  await tick();
  assert.deepEqual(f.calls.cancel, ["req-1"]);
  f.notes().forEach((note) => assert.match(note, /Stopped waiting/));
  qb.remove();
  assert.deepEqual(f.calls.cancel, ["req-1"]);
});

test("leaving the page takes its questions back from Claude", async () => {
  const f = await draw({ aiStatus: async () => CLAUDE });
  await qb.answerAll();
  f.dom.window.dispatchEvent(new f.dom.window.Event("pagehide"));
  assert.deepEqual(f.calls.cancel, ["req-1"]);
  assert.equal(f.doc.getElementById(qb.HOST_ID), null);
});

test("a form that holds an answer HireLoop AI wrote is known, until that box is emptied", async () => {
  const f = await draw();
  assert.equal(qb.holdsWritten(f.results), false);
  await qb.answerAll();
  assert.equal(qb.holdsWritten(f.results), true);
  [1, 2, 3].forEach((n) => { f.box(n).value = ""; });
  assert.equal(qb.holdsWritten(f.results), false);
  qb.remove();
});

test("while Claude is waited for, each note says so and links to Claude with nothing but the phrase", async () => {
  let state = { answers: {}, done: false };
  const f = await draw({ aiStatus: async () => CLAUDE, answers: async () => state });
  await qb.answerAll();
  const links = [...f.shadow.querySelectorAll("[role=status] a")];
  assert.equal(links.length, 3);
  for (const link of links) {
    assert.equal(link.href, "https://claude.ai/new?q=Answer%20my%20HireLoop%20questions");
    assert.equal(link.target, "_blank");
    assert.equal(link.rel, "noopener noreferrer", "Claude never learns which job page it came from");
  }
  assert.match(f.notes()[0], /^Waiting for your Claude\./);
  assert.doesNotMatch(f.notes()[0], /is writing/);
  assert.match(f.notes()[0], /Keep answering my HireLoop questions/);
  state = { answers: { q1: "A.", q2: "B.", q3: "C." }, done: true };
  await tick(30);
  assert.equal(f.shadow.querySelectorAll("[role=status] a").length, 0, "the link goes once the answer is in");
  qb.remove();
});

const json = (body) => ({ ok: true, status: 200, json: async () => body, headers: new Map() });

test("service worker: answering on fill is on unless it was turned off", async () => {
  const { auto, ...server } = LOCAL;
  assert.equal((await worker(async () => json(server))({ type: "aiStatus" })).data.auto, auto);
  assert.equal((await worker(async () => json(server), { local: { answerOnFill: false } })({ type: "aiStatus" })).data.auto, false);
});
