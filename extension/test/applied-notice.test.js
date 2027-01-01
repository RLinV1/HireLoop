"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { worker } = require("./helpers.js");
const { saidCount } = require("../src/content/submitted.js");

const JOB_ID = "11111111-2222-3333-4444-555555555555";
const OTHER_ID = "99999999-2222-3333-4444-555555555555";
const MEOW = "https://jobs.ashbyhq.com/meow/277055dc-d55f-4afd-93df-ac2b659fcec8";
const OTHER_MEOW = "https://jobs.ashbyhq.com/meow/d877b189-6f43-4e4e-ac89-54936b57dac8";
const APPLIED = { job_id: JOB_ID, stage: "applied", applied_at: "2026-12-30T15:00:00Z" };
const PANEL = "chrome-extension://me/src/popup/popup.html";

const tick = () => new Promise((resolve) => setTimeout(resolve, 150));
const reply = (status, body) => ({ ok: status < 300, status, json: async () => body, headers: new Map() });

function setup({ answers = { [MEOW]: APPLIED }, status = 200, local = {}, before } = {}) {
  const asked = [];
  const draws = [];
  const listeners = [];
  const tabs = { 1: MEOW, 2: MEOW };
  const send = worker(async (url, init) => {
    if (url.endsWith("/autofill/applied")) {
      const page = JSON.parse(init.body).page_url;
      asked.push(page);
      if (before) await before(page);
      return status === 200 ? reply(200, answers[page] || null) : reply(status, { detail: "Not Found" });
    }
    return reply(200, { job_id: JOB_ID, applied_at: "2026-12-30T15:00:00Z", stage: "applied" });
  }, {
    local: { webUrl: "http://localhost:3000", ...local },
    chromeExtra: {
      tabs: {
        get: async (id) => ({ id, url: tabs[id] }),
        onUpdated: { addListener: (listener) => listeners.push(listener) },
        onRemoved: { addListener() {} },
      },
      scripting: {
        executeScript: async ({ target, func, args }) => {
          if (func && func.name === "drawApplied") draws.push({ tabId: target.tabId, said: args[0] });
          return [{ result: null }];
        },
      },
    },
  });
  const update = async (tabId, url, info = { status: "complete" }) => {
    tabs[tabId] = url;
    for (const listener of listeners) listener(tabId, info);
    await tick();
  };
  const shown = () => draws.filter((d) => d.said);
  return { send, asked, draws, tabs, update, shown };
}

test("opening the form of an applied job says so, asking by the posting's address", async () => {
  const t = setup();
  await t.update(1, `${MEOW}/application`);

  assert.deepEqual(t.asked, [MEOW]);
  assert.deepEqual(JSON.parse(JSON.stringify(t.shown())), [{
    tabId: 1,
    said: { at: `${MEOW}/application`, jobId: JOB_ID, line: "Applied Dec 30, 2026", link: `http://localhost:3000/applications/${JOB_ID}`, appearance: "system" },
  }]);
});

for (const [stage, label] of [["interviewing", "Interviewing"], ["offer", "Offer"], ["rejected", "Rejected"]]) {
  test(`a job at ${stage} is named by its stage`, async () => {
    const t = setup({ answers: { [MEOW]: { ...APPLIED, stage } } });
    await t.update(1, MEOW);
    assert.equal(t.shown()[0].said.line, label);
  });
}

test("one page is asked about once, however often Chrome reports it", async () => {
  const t = setup();
  await t.update(1, MEOW, { url: MEOW, status: "loading" });
  await t.update(1, MEOW);
  assert.equal(t.asked.length, 1);
});

test("ordinary browsing and a company's list of jobs are never sent", async () => {
  const t = setup();
  await t.update(1, "https://news.example.test/jobs/12345");
  await t.update(1, "https://jobs.ashbyhq.com/meow");
  assert.deepEqual(t.asked, []);
  assert.deepEqual(t.shown(), []);
});

test("a job never applied to shows nothing", async () => {
  const t = setup();
  await t.update(1, OTHER_MEOW);
  assert.deepEqual(t.asked, [OTHER_MEOW]);
  assert.deepEqual(t.shown(), []);
});

test("moving to another job in the same page takes the notice away", async () => {
  const t = setup();
  await t.update(1, MEOW);
  await t.update(1, OTHER_MEOW, { url: OTHER_MEOW });
  assert.equal(t.draws.at(-1).said, null);
  await t.update(1, "https://jobs.ashbyhq.com/meow", { url: "https://jobs.ashbyhq.com/meow" });
  assert.equal(t.draws.at(-1).said, null);
});

test("a slow answer for one job never draws on the next", async () => {
  let release;
  const held = new Promise((resolve) => { release = resolve; });
  const t = setup({ before: (page) => (page === MEOW ? held : null) });
  await t.update(1, MEOW);
  await t.update(1, OTHER_MEOW, { url: OTHER_MEOW });
  release();
  await tick();
  assert.deepEqual(t.shown(), []);
});

test("a server without the route is asked once, quietly", async () => {
  const t = setup({ status: 404 });
  await t.update(1, MEOW);
  await t.update(1, OTHER_MEOW, { url: OTHER_MEOW });
  assert.equal(t.asked.length, 1);
  assert.deepEqual(t.shown(), []);
});

test("signed out, nothing is sent", async () => {
  const t = setup();
  delete t.send.store.session.accessToken;
  await t.update(1, MEOW);
  assert.deepEqual(t.asked, []);
});

test("Auto Apply's own tab gets no notice", async () => {
  const t = setup();
  t.send.store.session.queueTabs = { 1: { jobId: OTHER_ID, url: MEOW, state: "filling" } };
  await t.update(1, MEOW);
  assert.deepEqual(t.shown(), []);
});

test("closed, it stays closed for that job in that tab only", async () => {
  const t = setup();
  await t.update(1, MEOW);
  assert.equal((await t.send({ type: "appliedClosed", jobId: JOB_ID }, 1, MEOW)).ok, true);
  await t.update(1, `${MEOW}/application`, { url: `${MEOW}/application` });
  assert.equal(t.shown().length, 1);
  await t.update(2, MEOW);
  assert.equal(t.shown().at(-1).tabId, 2);
});

test("the submit that just happened in a tab brings no notice", async () => {
  const t = setup();
  const sent = await t.send({ type: "submitConfirmed", job: { company: "Meow", title: "Engineer" } }, 1, `${MEOW}/application`);
  assert.equal(sent.data, true);
  await t.update(1, `${MEOW}/application`);
  assert.deepEqual(t.shown(), []);
});

test("the side panel gets the same fact for its tab, at the address Chrome gives", async () => {
  const t = setup();
  const got = await t.send({ type: "applied", tabId: 1, pageUrl: OTHER_MEOW }, 1, PANEL, { tab: undefined });
  assert.deepEqual(JSON.parse(JSON.stringify(got.data)), { at: MEOW, jobId: JOB_ID, line: "Applied Dec 30, 2026", link: `http://localhost:3000/applications/${JOB_ID}` });
  assert.deepEqual(t.asked, [MEOW]);
});

test("a page cannot ask", async () => {
  const t = setup();
  assert.equal((await t.send({ type: "applied", tabId: 1 }, 1, MEOW)).ok, false);
  assert.deepEqual(t.asked, []);
});

async function drawing(said, { url = MEOW } = {}) {
  const t = setup();
  let draw;
  const send = worker(async (address) => reply(200, address.endsWith("/autofill/applied") ? APPLIED : null), {
    chromeExtra: {
      tabs: { get: async (id) => ({ id, url: MEOW }), onUpdated: { addListener: (f) => { t.listener = f; } }, onRemoved: { addListener() {} } },
      scripting: { executeScript: async ({ func }) => { if (func?.name === "drawApplied") draw = func; return [{}]; } },
    },
  });
  t.listener(1, { status: "complete" });
  await tick();
  assert.ok(draw && send);
  const dom = new JSDOM('<!doctype html><body><h1>Engineer</h1><label>Name <input id="name"></label></body>', { url, runScripts: "outside-only", pretendToBeVisual: true });
  const sent = [];
  const roots = [];
  const attach = dom.window.Element.prototype.attachShadow;
  dom.window.Element.prototype.attachShadow = function keep(init) {
    assert.equal(init.mode, "closed");
    const root = attach.call(this, init);
    roots.push(root);
    return root;
  };
  dom.window.matchMedia = () => ({ matches: false });
  dom.window.chrome = { runtime: { sendMessage: async (m) => { sent.push(m); } } };
  const run = (value) => dom.window.eval(`(${draw})(${JSON.stringify(value)})`);
  run(said);
  return { dom, run, sent, roots };
}

const SAID = { at: MEOW, jobId: JOB_ID, line: "Applied Dec 30, 2026", link: `http://localhost:3000/applications/${JOB_ID}`, appearance: "system" };

test("the notice names the job's date, links the Tracker, takes no focus and closes", async () => {
  const { dom, run, sent, roots } = await drawing(SAID);
  const { document } = dom.window;
  const root = roots[0];
  assert.match(root.textContent, /You already applied to this job/);
  assert.match(root.textContent, /Applied Dec 30, 2026/);
  assert.equal(root.querySelector("a").getAttribute("href"), SAID.link);
  assert.equal(root.querySelector("a").textContent, "View in Tracker");
  assert.equal(document.activeElement, document.body);
  assert.equal(root.querySelector("dialog, input, select, textarea"), null);
  assert.equal(document.querySelectorAll("#jfh-applied-host").length, 1);
  run(SAID);
  assert.equal(document.querySelectorAll("#jfh-applied-host").length, 1);
  roots.at(-1).querySelector("button[aria-label='Close']").click();
  assert.equal(document.getElementById("jfh-applied-host"), null);
  assert.deepEqual(JSON.parse(JSON.stringify(sent)), [{ type: "appliedClosed", jobId: JOB_ID }]);
});

test("nothing in the notice reads as the site confirming a submit", async () => {
  for (const line of [SAID.line, "Interviewing", "Offer", "Rejected", "Applied"]) {
    const { dom, roots } = await drawing({ ...SAID, line });
    const words = [...roots[0].querySelectorAll("strong, span, a, button")].map((el) => el.textContent).join(" ");
    assert.equal(saidCount(words), 0, words);
    assert.equal(saidCount(dom.window.document.documentElement.textContent), 0);
  }
});

test("it is not drawn on a page that has moved on, and null removes it", async () => {
  const moved = await drawing(SAID, { url: OTHER_MEOW });
  assert.equal(moved.dom.window.document.getElementById("jfh-applied-host"), null);
  const { dom, run } = await drawing(SAID);
  run(null);
  assert.equal(dom.window.document.getElementById("jfh-applied-host"), null);
});

test("the notice follows the panel's appearance", async () => {
  const { roots } = await drawing({ ...SAID, appearance: "dark" });
  assert.equal(roots[0].querySelector("[role='status']").className, "dark");
});
