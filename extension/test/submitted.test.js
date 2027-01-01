"use strict";

// Auto-track (src/content/submitted.js): the applicant's own Submit, then the
// page saying the application went in, tracks the job once. The helper only
// watches; it never presses anything.
const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { isConfirmation, frameConfirms, saidCount, postingUrl, trackedJob, watch, WATCH_MS } = require("../src/content/submitted.js");
const { isSubmitControl } = require("../src/content/fill.js");

test("hiring systems' confirmation pages count as submitted", () => {
  const yes = [
    { url: "https://job-boards.greenhouse.io/initech/jobs/123/confirmation", text: "" },
    { url: "https://boards.greenhouse.io/initech/jobs/123?application_confirmation=1", text: "" },
    { url: "https://jobs.lever.co/initech/0f1e2d/thanks", text: "" },
    { url: "https://jobs.ashbyhq.com/initech/abc/application", text: "Thanks for applying to Initech! We'll be in touch." },
    { url: "https://initech.wd5.myworkdayjobs.com/en-US/careers/job/x/apply", text: "Application Submitted. You can check its status in My Applications." },
    { url: "https://example.com/careers/42", text: "Your application has been submitted successfully." },
    { url: "https://example.com/careers/42", text: "We have received your application for Backend Intern." },
  ];
  for (const page of yes) assert.equal(isConfirmation(page), true, page.url + " " + page.text);
});

test("more ways a page says thank you count as submitted", () => {
  for (const text of [
    "Thank you for your submission",
    "Thank you for completing your application",
    "Thanks for taking the time to apply",
    "Your submission has been received.",
    "Thank you! We've got your application.",
    "Your application is on its way!",
    "Success! Your application is in.",
    "You have successfully completed your application",
    "Congratulations! Your application has now been submitted.",
    "Your application for Software Engineer, New Grad has been submitted",
    "Your application to Acme was sent",
    "Before you go\nThank you for applying",
  ]) assert.equal(isConfirmation({ url: "https://example.com/done", text }), true, text);
});

test("words about a later or earlier application are not this one going in", () => {
  for (const text of [
    "Once you've successfully submitted your application, we'll email you",
    "If you've applied in the last 6 months, please wait",
    "Once your application is complete, press Submit",
    "After your application has been submitted you can't change it",
    "You have applied to 3 jobs this month",
    "Your application is in progress",
    "Your application is incomplete",
    "We received your resume",
  ]) assert.equal(isConfirmation({ url: "https://example.com/apply/2", text }), false, text);
});

test("a form page, or words the page already had before Submit, don't count", () => {
  assert.equal(isConfirmation({ url: "https://job-boards.greenhouse.io/initech/jobs/123", text: "Apply for this job. Submit application" }), false);
  assert.equal(isConfirmation({ url: "https://jobs.lever.co/initech/0f1e2d/apply", text: "Please fix the errors below." }), false);
  const text = "FAQ: You'll see 'Application submitted' once you're done. Name* Email*";
  assert.equal(isConfirmation({ url: "https://example.com/apply", text, before: text }), false);
});

test("a page that already said it counts only when it says it again", () => {
  const help = "You've successfully submitted your application when this form closes. Name* Email*";
  assert.equal(saidCount(help), 1);
  assert.equal(isConfirmation({ url: "https://example.com/apply", text: help, before: help }), false);
  // The same help text plus a new thank-you after the press.
  assert.equal(isConfirmation({ url: "https://example.com/apply", text: help + " Thank you for applying!", before: help }), true);
});

// The service worker's re-check of every frame after a press (frameConfirms).
const pressed = { url: "https://jobs.example.test/apply", count: 1, top: "https://jobs.example.test/apply" };
const helpText = "You've successfully submitted your application when this form closes. Please fill in this field.";

test("frameConfirms: a Submit that failed validation is not an application", () => {
  assert.equal(frameConfirms({ url: pressed.url, text: helpText, frameId: 0 }, pressed), false);
  assert.equal(frameConfirms({ url: pressed.url + "#errors", text: helpText, frameId: 0 }, pressed), false);
});

test("frameConfirms: the pressed page saying it anew, or a new page of the site, counts", () => {
  assert.equal(frameConfirms({ url: pressed.url, text: helpText + " Thanks for applying!", frameId: 0 }, pressed), true);
  assert.equal(frameConfirms({ url: "https://jobs.example.test/apply/done", text: "Your application has been submitted.", frameId: 0 }, pressed), true);
  assert.equal(frameConfirms({ url: "https://jobs.lever.co/initech/1/thanks", text: "", frameId: 3 }, pressed), true);
});

test("frameConfirms: another site's frame never counts by its words", () => {
  const ad = { url: "https://ads.example.net/frame", text: "You've successfully applied! Claim your prize.", frameId: 4 };
  assert.equal(frameConfirms(ad, pressed), false);
  // An embedded form's own frame: the tab around it moved on to a thank-you page.
  const embedded = { url: "https://boards.greenhouse.io/embed/job_app?token=1", count: 0, top: "https://careers.initech.test/jobs/1" };
  assert.equal(frameConfirms({ url: "https://careers.initech.test/thanks", text: "Thank you for applying", frameId: 0 }, embedded), true);
  // ...but the careers page's own FAQ, still at the address it had, doesn't.
  assert.equal(frameConfirms({ url: embedded.top, text: "FAQ: after you've successfully applied we email you", frameId: 0 }, embedded), false);
});

test("frameConfirms: with no note of the press, words count for nothing", () => {
  assert.equal(frameConfirms({ url: pressed.url, text: "Thanks for applying!", frameId: 0 }, null), false);
});

test("postingUrl names the posting, not the form step", () => {
  assert.equal(postingUrl("https://jobs.lever.co/initech/0f1e2d/apply"), "https://jobs.lever.co/initech/0f1e2d");
  assert.equal(postingUrl("https://jobs.ashbyhq.com/initech/abc/application?utm=x"), "https://jobs.ashbyhq.com/initech/abc?utm=x");
  assert.equal(
    postingUrl("https://initech.wd5.myworkdayjobs.com/en-US/careers/job/NYC/Engineer_R1/apply/applyManually"),
    "https://initech.wd5.myworkdayjobs.com/en-US/careers/job/NYC/Engineer_R1",
  );
  assert.equal(postingUrl("https://job-boards.greenhouse.io/initech/jobs/123#app"), "https://job-boards.greenhouse.io/initech/jobs/123");
});

test("trackedJob is never blank", () => {
  assert.deepEqual(trackedJob({ company: "", title: "" }, "https://jobs.lever.co/initech/1/apply"), {
    url: "https://jobs.lever.co/initech/1",
    company: "jobs.lever.co",
    title: "Job application",
  });
});

function setup(html) {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { url: "https://example.com/apply", pretendToBeVisual: true });
  const doc = dom.window.document;
  let t = 0;
  const calls = [];
  const stop = watch(doc, {
    isSubmitControl,
    onAttempt: () => calls.push("attempt"),
    onConfirmed: () => calls.push("confirmed"),
    now: () => t,
    trusted: () => true,
  });
  const tick = (ms) => {
    t += ms;
  };
  const settle = () => new Promise((r) => setTimeout(r, 0));
  return { dom, doc, calls, stop, tick, settle };
}

test("the applicant's Submit, then a thank-you, is confirmed once", async () => {
  const { doc, calls, stop, settle } = setup(`<form id="f" onsubmit="return false"><input name="n"><button id="go">Submit application</button></form>`);
  doc.getElementById("f").addEventListener("submit", (e) => e.preventDefault());
  doc.getElementById("go").dispatchEvent(new doc.defaultView.MouseEvent("click", { bubbles: true }));
  assert.ok(calls.includes("attempt"));
  assert.ok(!calls.includes("confirmed"));
  doc.body.innerHTML = "<h1>Thank you for applying!</h1>";
  await settle();
  doc.body.appendChild(doc.createElement("p")).textContent = "Your application was received.";
  await settle();
  assert.deepEqual(calls.filter((c) => c === "confirmed"), ["confirmed"]);
  stop();
});

test("a click on something that isn't Submit, or an error after Submit, confirms nothing", async () => {
  const { doc, calls, stop, settle } = setup(`<form><button type="button" id="pick">Pick one</button><button id="go">Submit</button></form>`);
  doc.querySelector("form").addEventListener("submit", (e) => e.preventDefault());
  doc.getElementById("pick").dispatchEvent(new doc.defaultView.MouseEvent("click", { bubbles: true }));
  assert.deepEqual(calls, []);
  doc.getElementById("go").dispatchEvent(new doc.defaultView.MouseEvent("click", { bubbles: true }));
  doc.body.appendChild(doc.createElement("p")).textContent = "This field is required.";
  await settle();
  assert.ok(!calls.includes("confirmed"));
  stop();
});

test("a thank-you long after the watch ended confirms nothing", async () => {
  const { doc, calls, stop, tick, settle } = setup(`<form><button id="go">Submit</button></form>`);
  doc.querySelector("form").addEventListener("submit", (e) => e.preventDefault());
  doc.getElementById("go").dispatchEvent(new doc.defaultView.MouseEvent("click", { bubbles: true }));
  tick(WATCH_MS + 1);
  doc.body.innerHTML = "<h1>Thank you for applying!</h1>";
  await settle();
  assert.ok(!calls.includes("confirmed"));
  stop();
});

test("by default only a person's own (trusted) click counts", () => {
  const dom = new JSDOM(`<!doctype html><body><button type="button" id="go">Submit application</button></body>`, { url: "https://example.com/apply" });
  const doc = dom.window.document;
  const calls = [];
  const stop = watch(doc, { isSubmitControl, onAttempt: () => calls.push("attempt"), onConfirmed: () => calls.push("confirmed") });
  doc.getElementById("go").dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  assert.deepEqual(calls, []);
  stop();
});

// The service worker's half: one tracked application per submit.
const { worker, sampleData } = require("./helpers.js");

function recording() {
  const seen = [];
  const fetchImpl = async (url, init) => {
    seen.push({ url, method: init.method, body: init.body && JSON.parse(init.body) });
    const body = url.endsWith("/jobs/added-by-link") ? { job_id: "11111111-2222-3333-4444-555555555555", stage: "saved" }
      : url.includes("/autofill/me") ? sampleData()
        : url.endsWith("/gmail/notify") ? { sent: true }
          : { applied_at: "2026-12-12T00:00:00Z", sent_resume_id: null };
    return { ok: true, status: 200, json: async () => body, headers: new Map() };
  };
  return { seen, fetchImpl };
}

test("service worker: the applicant's submit, once confirmed, is tracked as Applied once", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl);
  const job = { company: "Initech", title: "Backend Intern" };
  assert.equal((await send({ type: "submitAttempt", job })).ok, true);
  assert.equal(seen.length, 0);
  const done = await send({ type: "submitConfirmed", job });
  assert.equal(done.data, true);
  assert.deepEqual(seen.map((c) => c.url), [
    "http://localhost:8000/jobs/added-by-link",
    "http://localhost:8000/jobs/11111111-2222-3333-4444-555555555555/applied",
    "http://localhost:8000/autofill/me",
    // The applicant's Gmail notice (sent only if they connected Gmail and left it on).
    "http://localhost:8000/applicants/00000000-0000-4000-8000-000000000001/gmail/notify",
  ]);
  assert.deepEqual(seen[0].body, { url: "https://jobs.example.test/apply", company: "Initech", title: "Backend Intern", track_only: true });
  assert.equal(seen[1].method, "POST");
  assert.deepEqual(seen[3].body, { kind: "submitted", title: "Backend Intern", company: "Initech", link: "https://jobs.example.test/apply" });
  // A second sign of the same submit tracks nothing more.
  assert.equal((await send({ type: "submitConfirmed", job })).data, false);
  assert.equal(seen.length, 4);
});

test("service worker: a notice that fails never undoes the tracking", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(async (url, init) => (url.endsWith("/gmail/notify") ? { ok: false, status: 503, json: async () => ({ detail: "Gmail is not set up" }), headers: new Map() } : fetchImpl(url, init)));
  const job = { company: "Initech", title: "Backend Intern" };
  await send({ type: "submitAttempt", job });
  assert.equal((await send({ type: "submitConfirmed", job })).data, true);
  assert.equal(seen.length, 3);
});

// The worker's own re-read of the tab (checkTab), as Chrome's tab events start it.
function tabWorker(frames) {
  const { seen, fetchImpl } = recording();
  let updated = null;
  const send = worker(fetchImpl, {
    chromeExtra: {
      tabs: { onUpdated: { addListener: (f) => { updated = f; } } },
      scripting: { executeScript: async () => frames },
    },
  });
  const press = (said) =>
    send({ type: "submitAttempt", job: { company: "Initech", title: "Backend Intern" }, said }, 1, "https://jobs.example.test/apply", {
      tab: { id: 1, windowId: 7, url: "https://jobs.example.test/apply" },
    });
  const loaded = async () => {
    updated(1, { status: "complete" });
    await new Promise((r) => setTimeout(r, 100));
  };
  const applied = () => seen.filter((c) => c.url.endsWith("/applied")).length;
  return { press, loaded, applied };
}

test("service worker: a page that only kept its help text after Submit tracks nothing", async () => {
  const t = tabWorker([{ frameId: 0, result: { url: "https://jobs.example.test/apply", text: helpText } }]);
  await t.press(1);
  await t.loaded();
  assert.equal(t.applied(), 0);
});

test("service worker: an ad frame's words after Submit track nothing", async () => {
  const t = tabWorker([
    { frameId: 0, result: { url: "https://jobs.example.test/apply", text: "Name* Email*" } },
    { frameId: 2, result: { url: "https://ads.example.net/x", text: "You've successfully applied!" } },
  ]);
  await t.press(0);
  await t.loaded();
  assert.equal(t.applied(), 0);
});

test("service worker: the page saying it went in after Submit is tracked once", async () => {
  const t = tabWorker([{ frameId: 0, result: { url: "https://jobs.example.test/apply", text: helpText + " Thank you for applying!" } }]);
  await t.press(1);
  await t.loaded();
  assert.equal(t.applied(), 1);
});

test("service worker: a confirmation the page draws after loading is looked for every second", async () => {
  const waits = [];
  const send = worker(recording().fetchImpl, { setTimeout: (fn, ms) => { waits.push(ms); return 0; } });
  await send({ type: "submitAttempt", job: { company: "Initech", title: "Backend Intern" } });
  for (let s = 1; s <= 10; s++) assert.ok(waits.includes(s * 1000), `${s} s`);
  assert.ok(waits.includes(15000));
});

test("service worker: a pressed job whose page moved on without saying so shows Needs you", async () => {
  const later = [];
  const { fetchImpl } = recording();
  const frames = [{ frameId: 0, result: { url: "https://jobs.example.test/next", text: "We will be in touch." } }];
  const send = worker(fetchImpl, { setTimeout: (fn, ms) => { later.push({ fn, ms }); return 0; }, chromeExtra: { scripting: { executeScript: async () => frames } } });
  const entry = (pressed) => ({ jobId: "00000000-0000-4000-8000-000000000101", url: "https://jobs.example.test/apply", state: "ready", ...(pressed ? { pressed } : {}) });
  for (const [pressed, state] of [[true, "needs_you"], [false, "ready"]]) {
    later.length = 0;
    send.store.session.queueTabs = { 1: entry(pressed) };
    await send({ type: "submitAttempt", job: { company: "Initech", title: "Backend Intern" } }, 1);
    const last = later.filter((one) => one.ms <= 30000).sort((a, b) => a.ms - b.ms).at(-1);
    last.fn();
    await new Promise((r) => setTimeout(r, 50));
    assert.equal(send.store.session.queueTabs[1].state, state);
  }
});

test("a resume sent with no answers to keep is still recorded with the application", async () => {
  const { seen, fetchImpl } = recording();
  const send = worker(fetchImpl);
  const job = { company: "Initech", title: "Backend Intern" };
  await send({ type: "chooseResume", choice: { kind: "uploaded", id: "00000000-0000-4000-8000-000000000201", name: "cv.pdf" } });
  await send({ type: "resume" });
  await send({ type: "submitAttempt", job, answers: [], attached: { resume: true } });
  await send({ type: "submitConfirmed", job });
  const sent = seen.find((c) => c.url.endsWith("/sent"));
  assert.ok(sent, "sent");
  assert.equal(sent.body.resume.id, "00000000-0000-4000-8000-000000000201");
});

test("the fill is told the panel's choices, on unless turned off", async () => {
  const { fetchImpl } = recording();
  assert.deepEqual({ ...(await worker(fetchImpl)({ type: "fillChoices" })).data }, { overwriteSite: true, tickAgreements: true, workdaySkills: true });
  assert.deepEqual({ ...(await worker(fetchImpl, { local: { overwriteSite: false, tickAgreements: false, workdaySkills: false } })({ type: "fillChoices" })).data }, { overwriteSite: false, tickAgreements: false, workdaySkills: false });
});
