"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { worker, sampleData } = require("./helpers.js");

const JOB_ID = "11111111-2222-3333-4444-555555555555";
const APPLICANT = "00000000-0000-4000-8000-000000000001";
const SENT = `http://localhost:8000/applicants/${APPLICANT}/applications/${JOB_ID}/sent`;

function recording({ sentStatus = 204, sentFails = 0, draft = null, draftStatus = 204 } = {}) {
  const seen = [];
  let failed = 0;
  const fetchImpl = async (url, init) => {
    seen.push({ url, method: init.method, body: init.body && JSON.parse(init.body) });
    const ok = (body) => ({ ok: true, status: 200, json: async () => body, headers: new Map() });
    if (url.endsWith("/jobs/added-by-link")) return ok({ job_id: JOB_ID, stage: "in_progress" });
    if (url.includes("/autofill/me")) return ok(sampleData());
    if (url.endsWith("/sent") && init.method === "GET") {
      return draft ? ok({ answers: draft, sent_at: "2026-12-15T00:00:00Z", draft: true }) : { ok: false, status: 404, json: async () => ({ detail: "None" }), headers: new Map() };
    }
    if (url.endsWith("/sent") && init.body && JSON.parse(init.body).draft) {
      return draftStatus === 204 ? { ok: true, status: 204, json: async () => { throw new Error("no body"); }, headers: new Map() } : { ok: false, status: draftStatus, json: async () => ({ detail: "Kept already" }), headers: new Map() };
    }
    if (url.endsWith("/sent")) {
      if (failed < sentFails) {
        failed++;
        return { ok: false, status: 503, json: async () => ({ detail: "Down" }), headers: new Map() };
      }
      if (sentStatus === 204) return { ok: true, status: 204, json: async () => { throw new Error("no body"); }, headers: new Map() };
      return { ok: false, status: sentStatus, json: async () => ({ detail: "Kept already" }), headers: new Map() };
    }
    return ok({ applied_at: "2026-12-15T00:00:00Z", sent_resume_id: null, sent: true });
  };
  return { seen, fetchImpl };
}

const job = { company: "Initech", title: "Backend Intern" };
const answers = [
  { question: "Full name", answer: "Sam Seeker", ai: false },
  { question: "Why us?", answer: "Because.", ai: true },
  { question: "Languages", answer: ["English", "Spanish"], ai: false },
];
const puts = (seen) => seen.filter((c) => c.method === "PUT");

test("a started form is added In progress once, from the posting's link", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl);
  const first = await send({ type: "formStarted", job }, 1, "https://jobs.lever.co/initech/abc/apply");
  assert.equal(first.ok, true);
  assert.equal(first.data, true);
  assert.deepEqual(seen.map((c) => c.url), ["http://localhost:8000/jobs/added-by-link"]);
  assert.deepEqual(seen[0].body, { url: "https://jobs.lever.co/initech/abc", company: "Initech", title: "Backend Intern", track_only: true, started: true });
  assert.equal((await send({ type: "formStarted", job }, 1, "https://jobs.lever.co/initech/abc/apply")).data, false);
  assert.equal((await send({ type: "formStarted", job }, 2, "https://jobs.lever.co/initech/abc")).data, false);
  assert.equal(seen.length, 1, "later steps and refills add no second job");
});

test("a started form is not reported with auto-track off, nor from the side panel", async () => {
  const off = recording();
  const sendOff = worker(off.fetchImpl, { local: { autoTrack: false } });
  assert.equal((await sendOff({ type: "formStarted", job })).data, false);
  assert.equal(off.seen.length, 0);
  const on = recording();
  const sendOn = worker(on.fetchImpl);
  const panel = await sendOn({ type: "formStarted", job }, 1, "chrome-extension://me/src/popup/popup.html", { tab: undefined });
  assert.equal(panel.ok, false);
  assert.equal(on.seen.length, 0);
});

test("a started form the server refused leaves no error and may be reported again", async () => {
  let down = true;
  const { seen, fetchImpl } = recording();
  const send = worker(async (url, init) => (down && url.endsWith("/added-by-link") ? { ok: false, status: 503, json: async () => ({ detail: "Down" }), headers: new Map() } : fetchImpl(url, init)));
  const first = await send({ type: "formStarted", job });
  assert.equal(first.ok, true);
  assert.equal(first.data, false);
  down = false;
  assert.equal((await send({ type: "formStarted", job })).data, true);
  assert.equal(seen.length, 1);
});

test("a job that was already applied is not reported as started again", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl);
  await send({ type: "submitAttempt", job });
  await send({ type: "submitConfirmed", job });
  const before = seen.length;
  assert.equal((await send({ type: "formStarted", job })).data, false);
  assert.equal(seen.length, before);
});

test("answers read at the applicant's submit are sent after the job is applied, and only then", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl);
  await send({ type: "submitAttempt", job, answers });
  assert.equal(seen.length, 0, "nothing is sent before the site confirms");
  assert.equal((await send({ type: "submitConfirmed", job })).data, true);
  const urls = seen.map((c) => `${c.method} ${c.url}`);
  assert.ok(urls.indexOf(`PUT ${SENT}`) > urls.indexOf(`POST http://localhost:8000/jobs/${JOB_ID}/applied`), "after applied");
  assert.deepEqual(puts(seen)[0].body, { answers });
  assert.equal((await send({ type: "submitConfirmed", job })).data, false);
  assert.equal(puts(seen).length, 1, "once");
});

test("a page's sensitive or malformed answers are dropped before they are kept", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl);
  await send({
    type: "submitAttempt",
    job,
    answers: [
      { question: "Full name", answer: "Sam", ai: false },
      { question: "Password", answer: "x", ai: false },
      { question: "Date of birth", answer: "2000-01-01", ai: false },
      { question: "Veteran status", answer: "No", ai: false },
      { question: "Nothing", answer: "", ai: false },
      { question: "Extra", answer: "y", ai: false, secret: "z" },
    ],
  });
  await send({ type: "submitConfirmed", job });
  assert.deepEqual(puts(seen)[0].body, { answers: [{ question: "Full name", answer: "Sam", ai: false }, { question: "Extra", answer: "y", ai: false }] });
});

test("a multi-step form keeps every step's answers and the latest value of a question", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl);
  await send({ type: "submitAttempt", job, answers: [{ question: "Name", answer: "Sam", ai: false }, { question: "Phone", answer: "1", ai: false }] });
  await send({ type: "submitAttempt", job, answers: [{ question: "Name", answer: "Samuel", ai: false }, { question: "Why us?", answer: "A", ai: true }] });
  await send({ type: "submitConfirmed", job });
  assert.deepEqual(puts(seen)[0].body.answers.map((a) => [a.question, a.answer, a.ai]), [["Name", "Samuel", false], ["Phone", "1", false], ["Why us?", "A", true]]);
});

test("a submit without a confirmation, and a submit by another tab, send no answers", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl);
  await send({ type: "submitAttempt", job, answers }, 1);
  await send({ type: "submitConfirmed", job }, 2);
  assert.equal(puts(seen).length, 0);
  assert.equal(seen.filter((c) => c.url.endsWith("/applied")).length, 1, "the other tab's own confirmation still counts as applied");
});

test("with auto-track off, nothing is kept or sent", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl, { local: { autoTrack: false } });
  await send({ type: "submitAttempt", job, answers });
  await send({ type: "submitConfirmed", job });
  assert.equal(seen.length, 0);
});

test("a tab that closed drops its answers", async () => {
  const { seen, fetchImpl } = recording();
  const closed = [];
  const send = worker(fetchImpl, { chromeExtra: { tabs: { onRemoved: { addListener: (f) => closed.push(f) } } } });
  await send({ type: "submitAttempt", job, answers }, 4);
  closed.forEach((f) => f(4));
  await new Promise((r) => setImmediate(r));
  await send({ type: "submitConfirmed", job }, 4);
  assert.equal(puts(seen).length, 0);
});

test("a send that fails is tried once more; the job still counts as applied", async () => {
  const { seen, fetchImpl } = recording({ sentFails: 1 });
  const send = worker(fetchImpl);
  await send({ type: "submitAttempt", job, answers });
  assert.equal((await send({ type: "submitConfirmed", job })).data, true);
  assert.equal(puts(seen).length, 2);
});

test("a send that fails twice says so in the badge title", async () => {
  const { seen, fetchImpl } = recording({ sentFails: 5 });
  const titles = [];
  const send = worker(fetchImpl, { chromeExtra: { action: { setTitle: async ({ title }) => titles.push(title) } } });
  await send({ type: "submitAttempt", job, answers });
  assert.equal((await send({ type: "submitConfirmed", job })).data, true);
  assert.equal(puts(seen).length, 2);
  assert.match(titles.at(-1), /Applied.*couldn't save your answers/);
});

test("an application the server already kept (409) is not an error", async () => {
  const { seen, fetchImpl } = recording({ sentStatus: 409 });
  const titles = [];
  const send = worker(fetchImpl, { chromeExtra: { action: { setTitle: async ({ title }) => titles.push(title) } } });
  await send({ type: "submitAttempt", job, answers });
  assert.equal((await send({ type: "submitConfirmed", job })).data, true);
  assert.equal(puts(seen).length, 1, "no retry");
  assert.doesNotMatch(titles.at(-1), /couldn't/);
});

const LETTER = "00000000-0000-4000-8000-0000000000dd";
const reported = (list, emptied = []) => ({ type: "draftSave", job, answers: list, emptied });
const drafts = (seen) => puts(seen).filter((c) => c.body.draft === true);

test("a started form's answers are saved as a draft, once while nothing changes", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl);
  await send({ type: "formStarted", job });
  assert.equal((await send(reported(answers))).data, true);
  assert.deepEqual(drafts(seen)[0].body, { answers, draft: true });
  assert.equal((await send(reported(answers))).data, true);
  assert.equal(drafts(seen).length, 1, "nothing changed, nothing sent");
});

test("a draft is never saved before the form started, signed out of tracking, or with tracking off", async () => {
  const early = recording();
  assert.equal((await worker(early.fetchImpl)(reported(answers))).data, false);
  assert.equal(early.seen.length, 0);
  const off = recording();
  const send = worker(off.fetchImpl, { local: { autoTrack: false } });
  await send({ type: "formStarted", job });
  assert.equal((await send(reported(answers))).data, false);
  assert.equal(off.seen.length, 0);
});

test("a draft keeps other steps' answers and drops the ones the applicant emptied", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl);
  await send({ type: "formStarted", job });
  await send(reported([{ question: "Name", answer: "Sam", ai: false }, { question: "Phone", answer: "1", ai: false }]));
  await send(reported([{ question: "Why us?", answer: "A", ai: true }]));
  assert.deepEqual(drafts(seen).at(-1).body.answers.map((a) => a.question), ["Name", "Phone", "Why us?"]);
  await send(reported([], ["Phone"]));
  assert.deepEqual(drafts(seen).at(-1).body.answers.map((a) => a.question), ["Name", "Why us?"]);
});

test("the draft saved before is read first, so an emptier form never overwrites it", async () => {
  const saved = [{ question: "Why us?", answer: "Kept", ai: true }];
  const { seen, fetchImpl } = recording({ draft: saved });
  const send = worker(fetchImpl);
  await send({ type: "formStarted", job });
  assert.deepEqual(JSON.parse(JSON.stringify((await send({ type: "draftGet", job })).data)), saved);
  await send(reported([{ question: "Name", answer: "Sam", ai: false }]));
  assert.deepEqual(drafts(seen)[0].body.answers.map((a) => a.question), ["Why us?", "Name"]);
});

test("a draft the sensitive filter would refuse is dropped, and sensitive ones are never saved", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl);
  await send({ type: "formStarted", job });
  await send(reported([{ question: "Date of birth", answer: "x", ai: false }, { question: "Name", answer: "Sam", ai: false }]));
  assert.deepEqual(drafts(seen)[0].body.answers, [{ question: "Name", answer: "Sam", ai: false }]);
});

test("a draft refused as already applied (409) is ignored quietly, and none follows the final send", async () => {
  const refused = recording({ draftStatus: 409 });
  const send = worker(refused.fetchImpl);
  await send({ type: "formStarted", job });
  assert.equal((await send(reported(answers))).data, true);
  const { seen, fetchImpl } = recording();
  const w = worker(fetchImpl);
  await w({ type: "formStarted", job });
  await w(reported(answers));
  await w({ type: "submitAttempt", job, answers });
  await w({ type: "submitConfirmed", job });
  const before = drafts(seen).length;
  assert.equal((await w(reported([{ question: "Late", answer: "x", ai: false }]))).data, false);
  assert.equal(drafts(seen).length, before);
  assert.equal(puts(seen).at(-1).body.draft, undefined, "the final send has no draft field");
});

test("a tab that closed drops its draft state", async () => {
  const { seen, fetchImpl } = recording();
  const closed = [];
  const send = worker(fetchImpl, { chromeExtra: { tabs: { onRemoved: { addListener: (f) => closed.push(f) } } } });
  await send({ type: "formStarted", job }, 4);
  await send(reported(answers), 4);
  closed.forEach((f) => f(4));
  await new Promise((r) => setImmediate(r));
  await send(reported(answers), 4);
  assert.equal(drafts(seen).length, 2, "saved again from the server's copy, as the tab's note was gone");
});

test("the final send names the resume HireLoop attached, only while the form still holds it", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl, { chromeExtra: {} });
  await send({ type: "submitAttempt", job, answers, attached: { resume: true } });
  await send({ type: "submitConfirmed", job });
  const body = puts(seen).at(-1).body;
  assert.equal(body.resume.kind === "uploaded" || body.resume.kind === "built", true);
  assert.match(body.resume.id, /^[0-9a-f-]{36}$/);
  assert.equal(body.cover_letter, undefined);
});

test("a replaced or removed file sends no resume, and an earlier step's file still counts", async () => {
  const replaced = recording();
  const a = worker(replaced.fetchImpl);
  await a({ type: "submitAttempt", job, answers, attached: { resume: false } });
  await a({ type: "submitConfirmed", job });
  assert.equal("resume" in puts(replaced.seen).at(-1).body, false);

  const steps = recording();
  const b = worker(steps.fetchImpl);
  await b({ type: "submitAttempt", job, answers, attached: { resume: true } });
  await b({ type: "submitAttempt", job, answers: [{ question: "Why us?", answer: "A", ai: true }], attached: { resume: null } });
  await b({ type: "submitConfirmed", job });
  assert.ok(puts(steps.seen).at(-1).body.resume);
});

test("the cover letter is named only when this worker gave that letter to the tab", async () => {
  const lookup = { letter: { id: LETTER, status: "ready" }, match: "job" };
  const { seen, fetchImpl } = recording();
  const base = fetchImpl;
  const send = worker(async (url, init) => (url.includes("/autofill/cover-letter") ? { ok: true, status: 200, json: async () => lookup, headers: new Map() } : base(url, init)));
  await send({ type: "coverLetter", pageUrl: "https://jobs.example.test/apply" });
  await send({ type: "submitAttempt", job, answers, attached: { letter: LETTER } });
  await send({ type: "submitConfirmed", job });
  assert.deepEqual(puts(seen).at(-1).body.cover_letter, { id: LETTER });

  const forged = recording();
  const w = worker(forged.fetchImpl);
  await w({ type: "submitAttempt", job, answers, attached: { letter: LETTER } });
  await w({ type: "submitConfirmed", job });
  assert.equal("cover_letter" in puts(forged.seen).at(-1).body, false, "an id the worker never gave is not sent");
});

test("a file reply that says it could not be kept does not fail the tracking", async () => {
  const { seen, fetchImpl } = recording();
  const titles = [];
  const send = worker(async (url, init) => (url.endsWith("/sent") && init.method === "PUT"
    ? (seen.push({ url, method: "PUT", body: JSON.parse(init.body) }), { ok: true, status: 200, json: async () => ({ resume_kept: false }), headers: new Map() })
    : fetchImpl(url, init)), { chromeExtra: { action: { setTitle: async ({ title }) => titles.push(title) } } });
  await send({ type: "submitAttempt", job, answers, attached: { resume: true } });
  assert.equal((await send({ type: "submitConfirmed", job })).data, true);
  assert.doesNotMatch(titles.at(-1), /couldn't/);
});

test("signing out forgets what the last person typed, so it never joins another account's draft", async () => {
  const { seen, fetchImpl } = recording();
  const session = { access_token: "t", refresh_token: "r", expires_in: 3600, expires_at: 4102444800 };
  const send = worker(async (url, init) => {
    if (url.endsWith("/autofill/session")) return { ok: true, status: 200, json: async () => session, headers: new Map() };
    return fetchImpl(url, init);
  });
  const panel = (message) => send(message, 1, "chrome-extension://me/src/popup/popup.html", { tab: undefined });
  await send({ type: "formStarted", job });
  await send({ type: "draftSave", job, answers });
  await send({ type: "submitAttempt", job, answers });
  assert.equal((await panel({ type: "signOut" })).ok, true);
  assert.equal((await panel({ type: "signIn", email: "other@example.com", password: "x" })).ok, true);
  assert.equal((await send({ type: "formStarted", job })).data, true, "the next person's form starts for them");
  const before = puts(seen).length;
  const theirs = [{ question: "Full name", answer: "Someone Else", ai: false }];
  await send({ type: "draftSave", job, answers: theirs });
  assert.deepEqual(puts(seen).slice(before).map((c) => c.body), [{ answers: theirs, draft: true }]);
  await send({ type: "submitConfirmed", job });
  assert.equal(puts(seen).filter((c) => !c.body.draft).length, 0, "the last person's submit is not sent for the next one");
});
