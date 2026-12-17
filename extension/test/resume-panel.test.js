"use strict";

// The panel's resume and ATS score (docs/extension-resume.md): the box
// shows the resume the form gets, switches it, and scores it; the service
// worker keeps the choice per tab and reads the page address from Chrome.

const test = require("node:test");
const assert = require("node:assert/strict");
const { load, worker: sharedWorker } = require("./helpers.js");
const panel = require("../src/content/panel.js");

const tick = () => new Promise((r) => setTimeout(r, 0));
const ID = (n) => `00000000-0000-4000-8000-00000000000${n}`;

const RESUMES = [
  { kind: "uploaded", id: ID(1), name: "old.pdf", starred: false, tailored_here: false, view_url: "http://localhost:3000/resumes/uploaded/1" },
  { kind: "built", id: ID(2), name: "Base Resume", starred: true, tailored_here: false, view_url: "http://localhost:3000/resumes/2" },
];

function score(resumeName, extra = {}) {
  return {
    score: 72, resume_name: resumeName, job_posting_id: ID(9), job_title: "Data Engineer", refined: false, refine_note: null,
    keywords: [{ keyword: "Python", kind: "required", found: true }, { keyword: "Docker", kind: "required", found: false }],
    suggestions: [{ priority: "high", text: "Name Docker if you have used it." }],
    ...extra,
  };
}

test("the box shows the starred resume, its score, and switches to another", async () => {
  const doc = load("greenhouse-like.html").window.document;
  const scored = [];
  const chosen = [];
  const viewed = [];
  const shadow = panel.render(doc, {
    results: [], job: { title: "Data Engineer", company: "Acme" },
    onResumes: async () => ({ resumes: RESUMES, chosen: RESUMES[1], picked: RESUMES[1], job_posting_id: ID(9) }),
    onChooseResume: async (r) => { chosen.push(r.id); return `Attached ${r.name}.`; },
    onViewResume: async (r) => { viewed.push(r.id); },
    onScore: async ({ resume, refine }) => { scored.push([resume.id, refine]); return score(resume.name); },
  });
  await tick(); await tick(); await tick();
  const text = shadow.textContent;
  assert.match(text, /Base Resume/);
  assert.match(text, /Starred/);
  assert.match(text, /72\/100/);
  assert.match(text, /Scored against your saved posting "Data Engineer"/);
  assert.match(text, /Keywords: 1 of 2\. Missing: Docker/);
  assert.equal(shadow.querySelector("a"), null, "no link to the web app's sign-in");
  const view = shadow.querySelector("button.view");
  assert.equal(view.textContent, "View");
  assert.equal(view.getAttribute("aria-label"), "View Base Resume");
  view.click();
  await tick(); await tick();
  assert.deepEqual(viewed, [ID(2)]);
  assert.deepEqual(scored, [[ID(2), false]]);

  const select = shadow.querySelector("select");
  select.value = "0";
  select.dispatchEvent(new doc.defaultView.Event("change"));
  await tick(); await tick(); await tick();
  assert.deepEqual(chosen, [ID(1)]);
  assert.deepEqual(scored[1], [ID(1), false]);
  assert.match(shadow.textContent, /Attached old\.pdf\./);
  shadow.querySelector("button.view").click();
  await tick(); await tick();
  assert.deepEqual(viewed, [ID(2), ID(1)], "View opens the resume switched to");

  const more = Array.from(shadow.querySelectorAll("button")).find((b) => b.textContent === "Get HireLoop AI suggestions");
  more.click();
  await tick(); await tick();
  assert.deepEqual(scored[2], [ID(1), true]);
  panel.remove(doc);
});

test("View is disabled while the file loads, and a failure shows in the box's status line", async () => {
  const doc = load("greenhouse-like.html").window.document;
  let fail = false;
  let release;
  const shadow = panel.render(doc, {
    results: [], job: {},
    onResumes: async () => ({ resumes: [RESUMES[1]], chosen: RESUMES[1], job_posting_id: null }),
    onChooseResume: async () => "",
    onViewResume: () => new Promise((resolve, reject) => { release = () => (fail ? reject(new Error("Your server is not reachable.")) : resolve()); }),
    onScore: async () => score("Base Resume"),
  });
  await tick(); await tick(); await tick();
  const view = shadow.querySelector("button.view");
  view.click();
  await tick();
  assert.equal(view.disabled, true);
  fail = true;
  release();
  await tick(); await tick();
  assert.equal(view.disabled, false);
  assert.match(shadow.querySelector(".resume > .note").textContent, /Your server is not reachable\./);
  panel.remove(doc);
});

test("without a view hook the box shows no View button", async () => {
  const doc = load("greenhouse-like.html").window.document;
  const shadow = panel.render(doc, {
    results: [], job: {},
    onResumes: async () => ({ resumes: [RESUMES[1]], chosen: RESUMES[1], job_posting_id: null }),
    onChooseResume: async () => "",
    onScore: async () => score("Base Resume"),
  });
  await tick(); await tick(); await tick();
  assert.equal(shadow.querySelector("button.view"), null);
  panel.remove(doc);
});

test("a page with no description says so instead of scoring keywords", async () => {
  const doc = load("greenhouse-like.html").window.document;
  const shadow = panel.render(doc, {
    results: [], job: {},
    onResumes: async () => ({ resumes: [RESUMES[1]], chosen: RESUMES[1], job_posting_id: null }),
    onChooseResume: async () => "",
    onScore: async () => score("Base Resume", { job_posting_id: null, keywords: [], suggestions: [] }),
  });
  await tick(); await tick(); await tick();
  assert.match(shadow.textContent, /No job description on this page/);
  assert.equal(shadow.querySelector("select"), null, "one resume: nothing to switch to");
  panel.remove(doc);
});

test("before a fill, a page with no saved posting shows no score, only a line to fill", async () => {
  const doc = load("greenhouse-like.html").window.document;
  const shadow = panel.render(doc, {
    results: [], job: {}, preview: true,
    onResumes: async () => ({ resumes: [RESUMES[1]], chosen: RESUMES[1], job_posting_id: null }),
    onChooseResume: async () => "",
    onScore: async () => score("Base Resume", { job_posting_id: null, keywords: [], suggestions: [], score: 12 }),
  });
  await tick(); await tick(); await tick();
  assert.match(shadow.textContent, /Fill to see your ATS score/);
  assert.doesNotMatch(shadow.textContent, /\/100|Scored against this page/);
  panel.remove(doc);
});

test("before a fill, a saved job that only this applicant tracks gets its score and one true line", async () => {
  const doc = load("greenhouse-like.html").window.document;
  let titled = null;
  const shadow = panel.render(doc, {
    results: [], job: {}, preview: true,
    onJobTitle: (t) => { titled = t; },
    onResumes: async () => ({ resumes: [RESUMES[1]], chosen: RESUMES[1], job_posting_id: ID(9) }),
    onChooseResume: async () => "",
    onScore: async () => score("Base Resume", { job_posting_id: null, job_title: "Data Engineer" }),
  });
  await tick(); await tick(); await tick();
  assert.match(shadow.textContent, /72\/100/);
  assert.doesNotMatch(shadow.textContent, /Fill to see your ATS score/);
  assert.equal(titled, "Data Engineer");
  panel.remove(doc);
});

test("a saved job with no description says so once, and the panel does not also ask to fill", async () => {
  const doc = load("greenhouse-like.html").window.document;
  const shadow = panel.render(doc, {
    results: [], job: {}, preview: true,
    onResumes: async () => ({ resumes: [RESUMES[1]], chosen: RESUMES[1], job_posting_id: ID(9) }),
    onChooseResume: async () => "",
    onScore: async () => score("Base Resume", { job_posting_id: null, keywords: [], suggestions: [] }),
  });
  await tick(); await tick(); await tick();
  assert.match(shadow.textContent, /saved job has no description/);
  assert.doesNotMatch(shadow.textContent, /Fill to see your ATS score|No job description on this page/);
  panel.remove(doc);
});

test("before a fill, a saved posting's score is shown", async () => {
  const doc = load("greenhouse-like.html").window.document;
  const shadow = panel.render(doc, {
    results: [], job: {}, preview: true,
    onResumes: async () => ({ resumes: [RESUMES[1]], chosen: RESUMES[1], job_posting_id: ID(9) }),
    onChooseResume: async () => "",
    onScore: async () => score("Base Resume"),
  });
  await tick(); await tick(); await tick();
  assert.match(shadow.textContent, /72\/100/);
  panel.remove(doc);
});

test("a page address the panel cannot read gets the toolbar line and no resume box", () => {
  const doc = load("greenhouse-like.html").window.document;
  const shadow = panel.render(doc, { results: [], preview: true, noPage: true, job: {} });
  assert.match(shadow.textContent, /Allow HireLoop on job sites/);
  assert.equal(shadow.querySelector(".resume"), null);
  panel.remove(doc);
});

test("with no resume saved the box says how to add one", async () => {
  const doc = load("greenhouse-like.html").window.document;
  const shadow = panel.render(doc, {
    results: [], job: {},
    onResumes: async () => ({ resumes: [], chosen: null, picked: null, job_posting_id: null }),
    onChooseResume: async () => "",
    onScore: async () => { throw new Error("not called"); },
  });
  await tick(); await tick();
  assert.match(shadow.textContent, /Add a resume in HireLoop/);
  panel.remove(doc);
});

// The service worker in a sandbox (test/helpers.js), on a Workday form by default.
function worker(fetchImpl) {
  const send = sharedWorker(fetchImpl);
  return (message, tab = 1, url = "https://acme.wd5.myworkdayjobs.com/en-US/careers/job/X_R1/apply", extra) => send(message, tab, url, extra);
}

const json = (body) => ({ ok: true, status: 200, json: async () => body, headers: new Map([["content-type", "application/json"]]) });
const pdf = () => ({ ok: true, status: 200, arrayBuffer: async () => new Uint8Array([37, 80]).buffer, headers: new Map([["content-type", "application/pdf"]]) });

test("service worker: the page address comes from Chrome, and a switch holds for that tab only", async () => {
  const calls = [];
  const send = worker(async (url, init) => {
    calls.push({ url, body: init && init.body ? JSON.parse(init.body) : null });
    if (url.includes("/autofill/resumes?")) return json({ resumes: RESUMES, picked: RESUMES[1], job_posting_id: null });
    if (url.endsWith("/file")) return pdf();
    return json(score("x"));
  });

  const list = await send({ type: "resumes", pageUrl: "https://evil.example/" });
  assert.ok(list.ok, list.error);
  assert.ok(calls[0].url.startsWith("http://localhost:8000/autofill/resumes?page_url=https%3A%2F%2Facme.wd5"));
  assert.equal(list.data.chosen.id, ID(2), "no switch yet: the server's pick");

  assert.ok((await send({ type: "chooseResume", choice: { kind: "uploaded", id: ID(1), name: "old.pdf" } })).ok);
  assert.equal((await send({ type: "resumes" })).data.chosen.id, ID(1));
  assert.equal((await send({ type: "resumes" }, 2)).data.chosen.id, ID(2), "another tab keeps the pick");

  const file = await send({ type: "resume" });
  assert.ok(file.ok, file.error);
  assert.equal(file.data.name, "old.pdf");
  assert.ok(calls.some((c) => c.url === `http://localhost:8000/autofill/resumes/uploaded/${ID(1)}/file`));

  const panelPage = (message) => send(message, 1, "chrome-extension://me/src/popup/popup.html", { tab: undefined });
  assert.equal((await send({ type: "resumeFile", kind: "built", id: ID(2) })).ok, false, "a web page's script cannot ask for the file");
  const named = await panelPage({ type: "resumeFile", kind: "built", id: ID(2) });
  assert.ok(named.ok, named.error);
  assert.equal(named.data.type, "application/pdf");
  assert.equal(named.data.base64, "JVA=");
  assert.ok(calls.some((c) => c.url === `http://localhost:8000/autofill/resumes/built/${ID(2)}/file`));
  const before = calls.length;
  assert.equal((await panelPage({ type: "resumeFile", kind: "other", id: ID(2) })).ok, false);
  assert.equal((await panelPage({ type: "resumeFile", kind: "built", id: "../../x" })).ok, false);
  assert.equal(calls.length, before, "a bad name never reaches the server");

  await send({ type: "atsScore", title: "Engineer", description: "Python", refine: false, pageUrl: "https://evil.example/" });
  const scoreCall = calls.find((c) => c.url.endsWith("/autofill/ats-score"));
  assert.equal(scoreCall.body.page_url, "https://acme.wd5.myworkdayjobs.com/en-US/careers/job/X_R1/apply");
  assert.equal(scoreCall.body.resume_kind, "uploaded");
  assert.equal(scoreCall.body.resume_id, ID(1));

  const bad = await send({ type: "chooseResume", choice: { kind: "other", id: "../../x" } });
  assert.equal(bad.data, null, "a malformed choice clears it instead of reaching a URL");
});
