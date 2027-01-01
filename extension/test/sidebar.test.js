"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const { compileFile } = require("./helpers.js");

const src = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = (ms = 5) => new Promise((r) => setTimeout(r, ms));

async function setup({ tabs, hiring = () => false, own, framed = false, storage, listed = () => false, applied = () => null }) {
  const dom = new JSDOM(src("src/popup/popup.html").replace(/<script[^>]*><\/script>/g, ""), { pretendToBeVisual: true });
  const attach = dom.window.Element.prototype.attachShadow;
  dom.window.Element.prototype.attachShadow = function open(init) { return attach.call(this, { ...init, mode: "open" }); };
  const calls = { sent: [], request: [], fill: [], say: [], allowed: 0 };
  let active = 1;
  let pending = null;
  let activated;
  let receive;
  const chrome = {
    runtime: { id: "me", onMessage: { addListener(fn) { receive = fn; } } },
    storage,
    tabs: {
      query: async () => [{ id: active, windowId: 1 }],
      get: async (id) => tabs[id],
      getCurrent: async () => own,
      sendMessage: async (id, message, options) => message.action === "resumes"
        ? { ok: true, data: { resumes: [], chosen: null, job_posting_id: listed(`frame ${options.documentId}`) ? "job" : null } } : {},
      connect: () => ({ onDisconnect: { addListener() {} }, disconnect() {} }),
      onActivated: { addListener(fn) { activated = fn; } },
      onUpdated: { addListener() {} },
      onRemoved: { addListener() {} },
    },
  };
  Object.assign(globalThis, { document: dom.window.document, chrome, window: dom.window });
  delete require.cache[require.resolve("../src/content/panel.js")];
  delete require.cache[require.resolve("../src/content/job.js")];
  globalThis.__jfh = {};
  globalThis.__jfh.job = require("../src/content/job.js");
  globalThis.__jfh.panel = require("../src/content/panel.js");
  globalThis.__jfh.text = require("../src/content/text.js");
  globalThis.jfhAts = require("../src/shared/ats.js");
  const sidebar = compileFile("popup/sidebar.js", [], "\nreturn sidebar;")();
  const ready = sidebar({
    framed,
    say: (m) => calls.say.push(m),
    resetPage() {},
    send: async (message) => {
      if (message.type === "applied") return { ok: true, data: applied(message.tabId) };
      calls.sent.push(message.type);
      if (message.type === "hiringHost") return { ok: true, data: hiring(message.url) };
      if (message.type === "resumes") return { ok: true, data: { resumes: [], chosen: null, job_posting_id: listed(message.pageUrl) ? "job" : null } };
      return { ok: true, data: {} };
    },
    fill: async (id) => { calls.fill.push(id); return true; },
    allow: () => {
      calls.request.push("https://*/*");
      pending = Promise.withResolvers();
      return pending.promise.then((granted) => {
        if (granted) calls.allowed++;
        return granted;
      });
    },
  });
  ready(true);
  await tick(20);
  const shadow = () => document.querySelector("#jfh-panel-host").shadowRoot;
  return {
    calls, ready, shadow, tabs,
    answer: async (granted) => { pending.resolve(granted); await tick(20); },
    review: async (frameId, results) => {
      receive({ type: "reviewReady", id: 1, results, job: { title: `Frame ${frameId}` } }, { id: "me", tab: { id: 1, windowId: 1 }, frameId, documentId: `d${frameId}` });
      await tick(20);
    },
    switchTo: (id) => { active = id; },
    activate: async (id) => { activated({ tabId: id, windowId: 1 }); await tick(20); },
    press: () => shadow().querySelector(".act button.primary").click(),
  };
}

test("a tab the panel cannot read asks for nothing until Fill is pressed, then allows and fills that same tab", async () => {
  const tabs = { 1: { id: 1 }, 2: { id: 2, url: "https://boards.greenhouse.io/initech/jobs/1", title: "Backend Intern - Initech" } };
  const t = await setup({ tabs });
  assert.equal(t.calls.request.length, 0, "no prompt without a press");
  assert.match(t.shadow().textContent, /Allow HireLoop on job sites/);
  assert.match(t.shadow().textContent, /Press Fill and choose Allow once\. Or click the HireLoop icon on each tab\./);
  assert.deepEqual(t.calls.sent.filter((m) => m !== "hiringHost"), [], "nothing sent for a tab it cannot read");
  t.press();
  assert.equal(t.calls.request.length, 1, "the permission is asked in the click itself, before any await");
  t.switchTo(2);
  tabs[1] = { id: 1, url: "https://boards.greenhouse.io/initech/jobs/9", title: "Data Intern - Initech" };
  await t.answer(true);
  assert.deepEqual(t.calls.fill, [1], "the tab that was pressed is filled, not the one switched to");
  assert.equal(t.calls.allowed, 1);
});

test("declining keeps the toolbar message, fills nothing, and asks again only on the next press", async () => {
  const t = await setup({ tabs: { 1: { id: 1 } } });
  t.press();
  await t.answer(false);
  assert.deepEqual(t.calls.fill, []);
  assert.equal(t.calls.request.length, 1);
  assert.ok(t.calls.say.some((m) => /toolbar icon/i.test(m)), "the toolbar-icon message is shown");
  await tick(30);
  assert.equal(t.calls.request.length, 1, "no new prompt without a press");
  t.press();
  assert.equal(t.calls.request.length, 2);
  await t.answer(false);
});

test("a page that is not a job or hiring page sends nothing to the server, and Fill still works", async () => {
  const t = await setup({ tabs: { 1: { id: 1, url: "https://example.com/blog/post", title: "A blog post" } } });
  assert.match(t.shadow().textContent, /Open a job to fill it\./);
  assert.deepEqual(t.calls.sent.filter((m) => m !== "hiringHost"), []);
  t.press();
  await tick(20);
  assert.equal(t.calls.request.length, 0, "a readable tab needs no prompt");
  assert.deepEqual(t.calls.fill, [1]);
});

test("a hiring page shows its job and reads the resumes", async () => {
  const t = await setup({ tabs: { 1: { id: 1, url: "https://careers.example.com/x", title: "Engineer" } }, hiring: () => true });
  assert.ok(t.calls.sent.includes("resumes"));
});

test("the page opened as its own tab opens on Settings, and the side panel next to a page opens on the review", async () => {
  const tabs = { 1: { id: 1, url: "chrome-extension://me/src/popup/popup.html", title: "HireLoop" } };
  await setup({ tabs, own: tabs[1] });
  assert.equal(document.getElementById("home").hidden, false);
  assert.equal(document.getElementById("reviews").hidden, true);
  assert.equal(document.getElementById("settings").textContent, "Back to review");
  document.getElementById("settings").click();
  assert.equal(document.getElementById("home").hidden, true);
  assert.equal(document.getElementById("reviews").hidden, false);
  const asPanel = await setup({ tabs: { 1: { id: 1, url: "https://example.com/blog", title: "Blog" } } });
  assert.equal(document.getElementById("home").hidden, true);
  assert.equal(document.getElementById("reviews").hidden, false);
  assert.match(asPanel.shadow().textContent, /Open a job to fill it\./);
});

test("an extension tab with another tab active beside it keeps the review", async () => {
  const tabs = { 1: { id: 1, url: "https://example.com/blog", title: "Blog" }, 2: { id: 2, url: "chrome-extension://me/src/popup/popup.html" } };
  await setup({ tabs, own: tabs[2] });
  assert.equal(document.getElementById("home").hidden, true);
  assert.equal(document.getElementById("reviews").hidden, false);
});

test("the panel on a page stays with its own tab and opens on the review", async () => {
  const tabs = { 1: { id: 1, url: "https://example.com/blog", title: "Blog" }, 2: { id: 2, windowId: 1, url: "https://boards.greenhouse.io/initech/jobs/1", title: "Backend Intern - Initech" } };
  const t = await setup({ tabs, own: tabs[2], framed: true });
  assert.equal(document.getElementById("home").hidden, true);
  assert.match(t.shadow().textContent, /Initech/);
  await t.activate(1);
  assert.match(t.shadow().textContent, /Initech/);
  t.press();
  await tick(20);
  assert.deepEqual(t.calls.fill, [2]);
});

test("the side panel says why the queue's tab waits, and follows the change", async () => {
  globalThis.jfhQueue = require("../src/queue.js");
  const stored = { queueTabs: { 1: { reason: "press_apply" } } };
  let changed;
  const storage = { session: { get: async () => stored }, onChanged: { addListener(fn) { changed = fn; } } };
  await setup({ tabs: { 1: { id: 1, url: "https://example.com/blog", title: "Blog" } }, storage });
  const line = document.getElementById("queue-reason");
  assert.equal(line.textContent, require("../src/queue.js").REASONS.press_apply);
  assert.equal(line.hidden, false);
  delete stored.queueTabs[1].reason;
  changed({ queueTabs: {} }, "session");
  await tick(10);
  assert.equal(line.hidden, true);
});

test("only the application shows, with no menu of the page's other forms", async () => {
  const t = await setup({ tabs: { 1: { id: 1, windowId: 1, url: "https://initech.com/careers" } } });
  const row = (label, key) => ({ d: { kind: "text", label, index: 0 }, key, status: "filled", value: "Sam" });
  const open = () => [...document.querySelectorAll(".review")].filter((n) => !n.hidden).map((n) => n.dataset.frame);
  await t.review(0, [row("Email", "email")]);
  await t.review(4, [row("First Name", "first_name"), row("Last Name", "last_name")]);
  assert.deepEqual(open(), ["4"]);
  assert.equal(document.querySelector("#reviews select"), null);
});

const trackButton = (shadow) => [...shadow.querySelectorAll(".act button")].find((b) => b.textContent === "Add to Tracker" && !b.hidden);

test("Add to Tracker hides for a job HireLoop has, before and after a fill", async () => {
  const url = "https://boards.greenhouse.io/initech/jobs/1";
  const t = await setup({ tabs: { 1: { id: 1, windowId: 1, url, title: "Backend Intern - Initech" } }, listed: (at) => at === url || at === "frame d0" });
  assert.equal(trackButton(t.shadow()), undefined);
  await t.review(0, [{ d: { kind: "text", label: "Email", index: 0 }, key: "email", status: "filled", value: "Sam" }]);
  const shown = [...document.querySelectorAll(".review")].find((n) => !n.hidden);
  assert.equal(trackButton(shown.lastElementChild.shadowRoot), undefined);
});

test("Add to Tracker hides for a form in a frame when HireLoop has the page around it", async () => {
  const url = "https://initech.com/careers/7";
  const t = await setup({ tabs: { 1: { id: 1, windowId: 1, url } }, listed: (at) => at === url });
  await t.review(4, [{ d: { kind: "text", label: "Email", index: 0 }, key: "email", status: "filled", value: "Sam" }]);
  const shown = [...document.querySelectorAll(".review")].find((n) => !n.hidden);
  assert.equal(trackButton(shown.lastElementChild.shadowRoot), undefined);
});

test("Add to Tracker hides on a page that is no job posting, and that page's address is never sent", async () => {
  for (const url of ["https://example.com/blog/post", "https://www.google.com/search?q=backend+jobs"]) {
    const t = await setup({ tabs: { 1: { id: 1, url, title: "Backend jobs" } } });
    assert.equal(trackButton(t.shadow()), undefined, url);
    assert.ok(!t.calls.sent.includes("resumes"), url);
  }
});

test("Add to Tracker saves a job HireLoop does not have without filling it, on a known hiring site or a company's own", async () => {
  for (const url of ["https://boards.greenhouse.io/initech/jobs/1", "https://initech.example/careers/backend-intern"]) {
    const t = await setup({ tabs: { 1: { id: 1, url, title: "Backend Intern - Initech" } } });
    trackButton(t.shadow()).click();
    await tick(20);
    assert.ok(t.calls.sent.includes("trackPage"), url);
    assert.deepEqual(t.calls.fill, []);
    assert.match(t.shadow().querySelector(".act").textContent, /on your Tracker/i);
  }
});

test("Add to Tracker stays on the panel after a fill, and waits for access to the page", async () => {
  const t = await setup({ tabs: { 1: { id: 1, windowId: 1, url: "https://initech.com/careers" } } });
  await t.review(4, [{ d: { kind: "text", label: "Email", index: 0 }, key: "email", status: "filled", value: "Sam" }]);
  const shown = [...document.querySelectorAll(".review")].find((n) => !n.hidden);
  trackButton(shown.lastElementChild.shadowRoot).click();
  await tick(20);
  assert.ok(t.calls.sent.includes("trackPage"));
  const blocked = await setup({ tabs: { 1: { id: 1 } } });
  assert.equal(trackButton(blocked.shadow()), undefined);
});

test("the panel says when the tab's job was already applied to, and drops the line with the tab", async () => {
  const tabs = {
    1: { id: 1, url: "https://boards.greenhouse.io/initech/jobs/1", title: "Backend Intern - Initech" },
    2: { id: 2, url: "https://boards.greenhouse.io/initech/jobs/2", title: "Data Intern - Initech" },
  };
  const t = await setup({
    tabs, hiring: () => true,
    applied: (tabId) => (tabId === 1 ? { at: tabs[1].url, jobId: "j", line: "Applied Dec 30, 2026", link: "http://localhost:3000/applications/j" } : null),
  });
  const line = document.getElementById("applied");
  assert.equal(line.hidden, false);
  assert.match(line.textContent, /You already applied to this job.*Applied Dec 30, 2026/);
  assert.equal(line.querySelector("a").href, "http://localhost:3000/applications/j");
  t.switchTo(2);
  await t.activate(2);
  assert.equal(line.hidden, true);
});
