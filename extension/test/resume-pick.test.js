"use strict";

// Picking the resume a job gets before the fill (docs/extension-resume.md):
// the side panel's picker, the service worker sending that resume with every
// AI request (drafts and Ask Claude), and Auto Apply's Up Next pick reaching
// the tab its job opens in.

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { worker } = require("./helpers.js");
const pick = require("../src/popup/resume-pick.js");
const { create, resumeOf } = require("../src/queue.js");

const ID = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const RESUMES = [
  { kind: "uploaded", id: ID(1), name: "backend.pdf", starred: false, tailored_here: false, view_url: "" },
  { kind: "built", id: ID(2), name: "Base Resume", starred: true, tailored_here: false, view_url: "" },
];
const tick = () => new Promise((r) => setTimeout(r, 0));
const json = (body) => ({ ok: true, status: 200, json: async () => body, headers: new Map([["content-type", "application/json"]]) });

function sidePanel() {
  const doc = new JSDOM(`<div id="box" hidden><select id="pick"></select><p id="note"></p></div>`).window.document;
  return { doc, els: { box: doc.getElementById("box"), select: doc.getElementById("pick"), note: doc.getElementById("note") } };
}

test("label: the name, then built or file, starred and tailored", () => {
  assert.equal(pick.label(RESUMES[0]), "backend.pdf (file)");
  assert.equal(pick.label({ ...RESUMES[1], tailored_here: true }), "Base Resume (built, starred, tailored for this job)");
});

test("the picker lists the active tab's resumes, shows its pick and keeps a new one for that tab", async () => {
  const { els } = sidePanel();
  const sent = [];
  const send = async (m) => {
    sent.push(m);
    if (m.type === "resumes") return { ok: true, data: { resumes: RESUMES, chosen: RESUMES[1], picked: RESUMES[1] } };
    return { ok: true, data: m.choice };
  };
  const p = pick.mount(els, { send, activeTab: async () => ({ id: 41, url: "https://boards.greenhouse.io/acme/jobs/1" }) });
  await p.draw();

  assert.equal(els.box.hidden, false);
  assert.deepEqual(sent[0], { type: "resumes", tabId: 41, pageUrl: "https://boards.greenhouse.io/acme/jobs/1" });
  assert.deepEqual([...els.select.options].map((o) => o.textContent), ["backend.pdf (file)", "Base Resume (built, starred)"]);
  assert.equal(els.select.value, "1", "the tab's current resume is selected");
  assert.match(els.note.textContent, /HireLoop AI writes its answers from it/);

  els.select.value = "0";
  els.select.dispatchEvent(new els.select.ownerDocument.defaultView.Event("change"));
  await tick(); await tick();
  assert.deepEqual(sent[1], { type: "chooseResume", tabId: 41, choice: { kind: "uploaded", id: ID(1), name: "backend.pdf" } });
  assert.match(els.note.textContent, /Using backend\.pdf on this tab/);
});

test("the picker hides with no resume saved, no tab or an error, and can't switch with one resume", async () => {
  const { els } = sidePanel();
  let data = { resumes: [], chosen: null };
  const p = pick.mount(els, { send: async () => ({ ok: true, data }), activeTab: async () => ({ id: 3 }) });
  await p.draw();
  assert.equal(els.box.hidden, true);

  data = { resumes: [RESUMES[0]], chosen: RESUMES[0] };
  await p.draw();
  assert.equal(els.box.hidden, false);
  assert.equal(els.select.disabled, true);

  const off = pick.mount(sidePanel().els, { send: async () => ({ ok: false, error: "Signed out" }), activeTab: async () => ({ id: 3 }) });
  await off.draw();
  const none = sidePanel();
  await pick.mount(none.els, { send: async () => assert.fail("no tab, no call"), activeTab: async () => null }).draw();
  assert.equal(none.els.box.hidden, true);
});

/** The service worker with a server that answers the bundle, the resume list and the AI routes. */
function server(bundleResume = { id: ID(2), kind: "built", filename: "Base Resume.pdf", is_default: true }) {
  const calls = [];
  const send = worker(async (url, init) => {
    const body = init && init.body ? JSON.parse(init.body) : null;
    calls.push({ url, body });
    if (url.includes("/autofill/me")) return json({ applicant_id: ID(9), profile: {}, answers: {}, bank: { entries: [], skills: [] }, resume: bundleResume });
    if (url.includes("/autofill/resumes?")) return json({ resumes: RESUMES, picked: RESUMES[1], job_posting_id: null });
    if (url.endsWith("/autofill/draft")) return json({ answer: "x", missing: [], placeholders: [], uses_left: 1 });
    if (url.endsWith("/autofill/claude/requests")) return json({ id: ID(8) });
    throw new Error(`unexpected ${url}`);
  });
  return { send, calls, last: (path) => [...calls].reverse().find((c) => c.url.endsWith(path)) };
}

const PANEL = { url: "chrome-extension://me/src/popup/popup.html", tab: undefined };
const PAGE = "https://boards.greenhouse.io/acme/jobs/1";

test("a resume picked in the side panel goes with the tab's drafts and Ask Claude", async () => {
  const { send, last } = server();
  // The side panel names the tab; the page itself never can.
  const chosen = await send({ type: "chooseResume", tabId: 5, choice: { kind: "uploaded", id: ID(1), name: "backend.pdf" } }, 5, PANEL.url, { tab: undefined });
  assert.ok(chosen.ok, chosen.error);

  assert.ok((await send({ type: "draft", question: "Why us?" }, 5, PAGE)).ok);
  const draft = last("/autofill/draft").body;
  assert.equal(draft.resume_kind, "uploaded");
  assert.equal(draft.resume_id, ID(1));
  assert.equal(draft.page_url, PAGE, "the page address comes from Chrome");

  assert.ok((await send({ type: "claudeAsk", pageUrl: PAGE, questions: [{ id: "q1", question: "Why us?" }] }, 5, PAGE)).ok);
  const ask = last("/autofill/claude/requests").body;
  assert.equal(ask.resume_kind, "uploaded");
  assert.equal(ask.resume_id, ID(1));

  await send({ type: "draft", question: "Why us?" }, 6, PAGE);
  assert.equal(last("/autofill/draft").body.resume_id, ID(2), "another tab keeps the form's own resume");
});

test("with nothing picked, the AI reads the resume the form gets from the server", async () => {
  const { send, last } = server();
  await send({ type: "draft", question: "Why us?" }, 1, PAGE);
  assert.equal(last("/autofill/draft").body.resume_kind, "built");
  assert.equal(last("/autofill/draft").body.resume_id, ID(2));

  const bare = server(null);
  await bare.send({ type: "draft", question: "Why us?" }, 1, PAGE);
  const body = bare.last("/autofill/draft").body;
  assert.equal(body.resume_kind, null);
  assert.equal(body.resume_id, null, "no resume saved: the server picks from the page");
});

test("resumeOf: Up Next's pick from the application's sent resume", () => {
  assert.deepEqual(resumeOf({ sent_resume: { name: "Data resume", built_resume_id: ID(2), uploaded_resume_id: null } }), { kind: "built", id: ID(2), name: "Data resume" });
  assert.deepEqual(resumeOf({ sent_resume: { name: "cv.pdf", built_resume_id: null, uploaded_resume_id: ID(1) } }), { kind: "uploaded", id: ID(1), name: "cv.pdf" });
  assert.equal(resumeOf({ sent_resume: { name: "gone", built_resume_id: null, uploaded_resume_id: null } }), null);
  assert.equal(resumeOf({ sent_resume: { built_resume_id: "../x" } }), null);
  assert.equal(resumeOf({ sent_resume: null }), null);
  assert.equal(resumeOf(null), null);
});

test("a queued job's tab gets Up Next's resume before it is filled", async () => {
  const JOB = "00000000-0000-4000-8000-000000000101";
  const order = [];
  const store = {};
  let served = false;
  const q = create({
    api: async (path) => {
      if (path.includes("/applications/next")) {
        if (served) return null;
        served = true;
        return {
          job: { id: JOB, title: "Data Engineer", company: "Acme", apply_url: PAGE },
          stage: "queued",
          sent_resume: { name: "Data resume", built_resume_id: ID(2), uploaded_resume_id: null },
        };
      }
      throw new Error(`unexpected ${path}`);
    },
    applicantId: async () => ID(9),
    signedIn: async () => true,
    permitted: async () => true,
    inject: async (tabId) => order.push(["inject", tabId]),
    chooseResume: async (tabId, choice) => order.push(["choose", tabId, choice]),
    tabs: { create: async () => ({ id: 77, status: "complete" }), get: async () => ({ id: 77, status: "complete" }) },
    windows: { update: async () => ({}) },
    store: { get: async (k) => store[k], set: async (v) => Object.assign(store, v) },
    badge: () => {},
  });
  const reply = await q.open({ jobIds: [JOB] });
  assert.equal(reply.opened, true);
  await tick(); await tick();
  assert.deepEqual(order[0], ["choose", 77, { kind: "built", id: ID(2), name: "Data resume" }]);
  assert.deepEqual(order[1], ["inject", 77], "the fill comes after the pick");
});
