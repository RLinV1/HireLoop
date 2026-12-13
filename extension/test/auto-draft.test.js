"use strict";

// Auto-draft: when an AI model can answer, the panel drafts each written
// question on its own and types the answer into its box while that box is
// empty. The applicant reads, edits and submits; nothing here submits.

const test = require("node:test");
const assert = require("node:assert/strict");
const { load, sampleData, worker } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll, fillAnswer } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");
const panel = require("../src/content/panel.js");

const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const READY = { writer: "local", local: true, claude: false, drafts_left: 20 };

async function form() {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { wait: () => Promise.resolve() });
  return { doc, results };
}

function view(results, extra = {}) {
  const inserted = [];
  return {
    inserted,
    view: {
      results,
      job: { company: "Initech", title: "Backend Intern" },
      onDraft: async () => ({ answer: "At Acme I built a billing service.", missing: [], placeholders: [], uses_left: 19 }),
      onInsert: () => {},
      onFillAnswer: (r, text) => {
        const went = fillAnswer(r.d, text);
        if (went) inserted.push([r.d.el.id, text]);
        return went;
      },
      ...extra,
    },
  };
}

test("pickWriter: the chosen writer first, else the other one that can answer", () => {
  assert.equal(panel.pickWriter(READY), "local");
  assert.equal(panel.pickWriter({ ...READY, writer: "claude", claude: true }), "claude");
  assert.equal(panel.pickWriter({ ...READY, writer: "claude", claude: false }), "local");
  assert.equal(panel.pickWriter({ ...READY, local: false, claude: true }), "claude");
  assert.equal(panel.pickWriter({ ...READY, drafts_left: 0 }), null, "no drafts left today");
  assert.equal(panel.pickWriter({ ...READY, drafts_left: 0, claude: true }), "claude");
  assert.equal(panel.pickWriter({ ...READY, local: false, claude: true }, false), null, "Claude needs the Ask Claude box");
  assert.equal(panel.pickWriter({ off: true }), null);
  assert.equal(panel.pickWriter(null), null);
});

test("pickWriter: the applicant's own API key comes first, with no daily limit", () => {
  assert.equal(panel.pickWriter({ ...READY, api_key: "anthropic" }), "key");
  assert.equal(panel.pickWriter({ ...READY, writer: "claude", claude: true, api_key: "openai" }), "key");
  assert.equal(panel.pickWriter({ ...READY, drafts_left: 0, api_key: "openai" }), "key", "the daily limit is the site's, not the key's");
  assert.equal(panel.pickWriter({ off: true, api_key: "anthropic" }), null, "the setting off still wins");
  // The live site runs no model: Claude or ChatGPT over MCP, or nothing.
  const live = { writer: "local", local: false, claude: false, drafts_left: 20, hosted: true };
  assert.equal(panel.pickWriter(live), null);
  assert.equal(panel.pickWriter({ ...live, claude: true }), "claude");
});

test("with an API key saved, every written question is drafted on it", async () => {
  const { doc, results } = await form();
  let drafts = 0;
  const { view: v, inserted } = view(results, {
    onAiStatus: async () => ({ writer: "claude", local: false, claude: true, drafts_left: 0, api_key: "anthropic", hosted: true }),
    onDraft: async () => { drafts += 1; return { answer: "I want to build payments at Initech.", missing: [], placeholders: [], uses_left: 0 }; },
    onAskClaude: async () => { throw new Error("Claude is not asked when a key is saved"); },
    onClaudeAnswers: async () => ({ answers: {}, done: false }),
    onCancelClaude: async () => {},
  });
  const shadow = panel.render(doc, v);
  await tick();
  assert.equal(drafts, 1);
  assert.deepEqual(inserted, [["q_why", "I want to build payments at Initech."]]);
  assert.match(shadow.textContent, /Your Anthropic API key drafted 1 answer and put 1 in the form/);
  panel.remove(doc);
});

test("on the live site with nothing connected, the panel points to Claude, ChatGPT or an API key", async () => {
  const { doc, results } = await form();
  let drafts = 0;
  const shadow = panel.render(doc, view(results, {
    onDraft: async () => { drafts += 1; return {}; },
    onAiStatus: async () => ({ writer: "local", local: false, claude: false, drafts_left: 20, hosted: true }),
  }).view);
  await tick();
  assert.match(shadow.textContent, /Connect Claude or ChatGPT to HireLoop, or add your own API key/);
  assert.equal(drafts, 0);
  panel.remove(doc);
});

test("with a local model running, each written question is drafted and put in its empty box", async () => {
  const { doc, results } = await form();
  let drafts = 0;
  const { view: v, inserted } = view(results, {
    onAiStatus: async () => READY,
    onDraft: async (r) => {
      drafts += 1;
      assert.equal(r.d.el.id, "q_why");
      return { answer: "At Acme I built a billing service.", missing: [], placeholders: [], uses_left: 19 };
    },
  });
  const shadow = panel.render(doc, v);
  await tick();
  assert.equal(drafts, 1);
  assert.deepEqual(inserted, [["q_why", "At Acme I built a billing service."]]);
  assert.equal(doc.getElementById("q_why").value, "At Acme I built a billing service.");
  assert.equal(doc.getElementById("q_why").getAttribute("data-jfh"), "review", "marked for the applicant to read");
  assert.match(shadow.textContent, /drafted 1 answer and put 1 in the form/);
  assert.match(shadow.textContent, /put in the form\. Read it there/);
  assert.equal(shadow.querySelector("textarea").value, "At Acme I built a billing service.");
  assert.ok(Array.from(shadow.querySelectorAll("button")).some((b) => b.textContent === "Replace in form"));
  panel.remove(doc);
});

test("text already in the box is never replaced, and a draft with placeholders stays out of the form", async () => {
  const { doc, results } = await form();
  doc.getElementById("q_why").value = "My own words.";
  const { view: v, inserted } = view(results, { onAiStatus: async () => READY });
  let shadow = panel.render(doc, v);
  await tick();
  assert.deepEqual(inserted, []);
  assert.equal(doc.getElementById("q_why").value, "My own words.");
  assert.match(shadow.textContent, /already had text, so it was left as it was/);

  doc.getElementById("q_why").value = "";
  const held = view(results, {
    onAiStatus: async () => READY,
    onDraft: async () => ({ answer: "I am [name].", missing: [], placeholders: ["[name]"], uses_left: 18 }),
  });
  shadow = panel.render(doc, held.view);
  await tick();
  assert.deepEqual(held.inserted, []);
  assert.equal(doc.getElementById("q_why").value, "");
  assert.match(shadow.textContent, /Replace the placeholders, then insert it/);
  panel.remove(doc);
});

test("with no model running, or the setting off, nothing is drafted and the panel says why", async () => {
  const { doc, results } = await form();
  let drafts = 0;
  const onDraft = async () => { drafts += 1; return {}; };
  let shadow = panel.render(doc, view(results, { onDraft, onAiStatus: async () => ({ ...READY, local: false }) }).view);
  await tick();
  assert.match(shadow.textContent, /No AI model is running/);

  shadow = panel.render(doc, view(results, { onDraft, onAiStatus: async () => ({ off: true }) }).view);
  await tick();
  assert.match(shadow.textContent, /AI answers are off in the extension's settings/);

  shadow = panel.render(doc, view(results, { onDraft, onAiStatus: async () => ({ ...READY, drafts_left: 0 }) }).view);
  await tick();
  assert.match(shadow.textContent, /No drafts left today/);

  shadow = panel.render(doc, view(results, { onDraft, onAiStatus: async () => { throw new Error("Server down."); } }).view);
  await tick();
  assert.match(shadow.textContent, /Couldn't check your AI model, so nothing was drafted\. Server down\./);
  assert.equal(drafts, 0);
  assert.equal(doc.getElementById("q_why").value, "");
  panel.remove(doc);
});

test("a draft that fails stops auto-draft and says so", async () => {
  const { doc, results } = await form();
  const { view: v } = view(results, {
    onAiStatus: async () => READY,
    onDraft: async () => { throw new Error("Your AI model didn't answer."); },
  });
  const shadow = panel.render(doc, v);
  await tick();
  assert.match(shadow.textContent, /Stopped drafting after 0 of 1: Your AI model didn't answer\./);
  assert.equal(doc.getElementById("q_why").value, "");
  panel.remove(doc);
});

test("with Claude as the writer, the questions go to Claude and each answer goes into its empty box", async () => {
  const { doc, results } = await form();
  let sent = null;
  let drafts = 0;
  const { view: v, inserted } = view(results, {
    onAiStatus: async () => ({ writer: "claude", local: true, claude: true, drafts_left: 20 }),
    onDraft: async () => { drafts += 1; return {}; },
    onAskClaude: async (req) => { sent = req; return { id: "11111111-2222-3333-4444-555555555555" }; },
    onClaudeAnswers: async () => ({ answers: { q1: "I want to build payments at Initech." }, cover_letter: null, done: true }),
    onCancelClaude: async () => {},
  });
  const shadow = panel.render(doc, v);
  await tick(20);
  assert.deepEqual(sent.questions.map((q) => q.r.d.el.id), ["q_why"]);
  assert.equal(sent.coverLetter, false);
  assert.equal(drafts, 0, "the local model is not asked as well");
  assert.deepEqual(inserted, [["q_why", "I want to build payments at Initech."]]);
  assert.match(shadow.textContent, /Claude answered 1 of 1 question\. Read each one in the form before you submit\./);
  panel.remove(doc);
});

test("Ask Claude pressed by hand still leaves the answer out of the form until Insert", async () => {
  const { doc, results } = await form();
  const { view: v, inserted } = view(results, {
    onAskClaude: async () => ({ id: "x" }),
    onClaudeAnswers: async () => ({ answers: { q1: "Payments." }, done: true }),
    onCancelClaude: async () => {},
  });
  const shadow = panel.render(doc, v);
  Array.from(shadow.querySelectorAll("button")).find((b) => b.textContent === "Ask Claude").click();
  await tick();
  assert.deepEqual(inserted, []);
  assert.equal(doc.getElementById("q_why").value, "");
  panel.remove(doc);
});

test("fillAnswer types only into an empty box and never an empty answer", async () => {
  const { doc } = await form();
  const el = doc.getElementById("q_why");
  assert.equal(fillAnswer({ el }, "   "), false);
  assert.equal(fillAnswer({ el }, "Because payments."), true);
  assert.equal(el.value, "Because payments.");
  assert.equal(fillAnswer({ el }, "Something else."), false);
  assert.equal(el.value, "Because payments.");
  assert.equal(fillAnswer({ el: null }, "x"), false);
});

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body, headers: new Map() });

test("service worker: aiStatus reads GET /autofill/ai from the configured server", async () => {
  const seen = [];
  const send = worker(async (url, init) => {
    seen.push({ url, method: init.method || "GET" });
    return json(READY);
  });
  const reply = await send({ type: "aiStatus" });
  assert.equal(reply.ok, true, reply.error);
  assert.deepEqual({ ...reply.data }, READY);
  assert.deepEqual(seen, [{ url: "http://localhost:8000/autofill/ai", method: "GET" }]);
});

test("service worker: with AI answers turned off in the extension, aiStatus says off and asks no server (2026-12-13)", async () => {
  const seen = [];
  const send = worker(async (url) => { seen.push(url); return json(READY); }, { local: { autoDraft: false } });
  const reply = await send({ type: "aiStatus" });
  assert.equal(reply.ok, true, reply.error);
  assert.deepEqual({ ...reply.data }, { off: true });
  assert.deepEqual(seen.filter((u) => /\/autofill\/ai/.test(u)), []);
});
