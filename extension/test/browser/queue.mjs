// Auto Apply end to end in a real Chromium: the unpacked extension, a
// stand-in API that keeps a queue the way the server does (the routes
// extension/src/queue.js calls), fixture job pages in the style of
// Greenhouse, Lever, Workday, Ashby and SmartRecruiters, and a stand-in web
// app page that runs the web app's own client code
// (frontend/src/lib/autofill-extension.ts, bundled here) against the
// extension's bridge. It checks that the queue opens and fills the jobs,
// reports each fill's state, marks broken jobs failed, steps through a
// Workday form, closes and reopens tabs, and records a submit only when the
// applicant presses Submit themselves, until Settings > Auto Apply's Submit
// for me is turned on near the end: then one plain form's terms box is ticked
// and its Submit pressed for them. The fixture server refuses every POST and
// the test checks it saw none.
//
//   CHROME_PATH=/path/to/chromium node test/browser/queue.mjs
//
// Branded Google Chrome no longer loads unpacked extensions from the command
// line; use Chromium or Chrome for Testing.
import { testCopy, launch, servePages, checker, extensionDir } from "./harness.mjs";
import http from "node:http";
import path from "node:path";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { sampleData } = require("../helpers.js");

const API_PORT = 18775;
const PAGE_PORT = 18776;
const WEB_PORT = 18777;
const PAGES = `http://127.0.0.1:${PAGE_PORT}`;
const WEB = `http://localhost:${WEB_PORT}`;
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const APPLICANT = sampleData().applicant_id;

const job = (n) => `00000000-0000-4000-8000-0000000010${String(n).padStart(2, "0")}`;
// The queue, oldest first, as the server keeps it.
const JOBS = [
  { n: 1, title: "Platform Intern", company: "Hooli", form_url: "ftp://jobs.example.test/apply" }, // no web address to open
  { n: 2, title: "Backend Intern", company: "Initech", form_url: `${PAGES}/greenhouse-like.html` },
  { n: 3, title: "Data Intern", company: "Globex", form_url: `${PAGES}/lever-like.html` },
  { n: 4, title: "Senior Data Analyst", company: "Initech", form_url: `${PAGES}/workday-multistep.html` },
  { n: 5, title: "Frontend Intern", company: "Umbrella", form_url: `${PAGES}/ashby-like.html` },
  { n: 6, title: "Backend Intern", company: "Initech", form_url: `${PAGES}/submit-in-page.html` },
  { n: 7, title: "QA Intern", company: "Stark", form_url: `${PAGES}/smartrecruiters-like.html` },
  { n: 8, title: "Ops Intern", company: "Wayne", form_url: "http://127.0.0.1:1/apply" }, // nothing answers there
  { n: 9, title: "Data Intern", company: "Globex", form_url: `${PAGES}/submit-full-page.html` },
  // Queued only once Submit for me is turned on, near the end.
  { n: 20, title: "Platform Intern", company: "Hooli", form_url: `${PAGES}/submit-terms.html`, held: true },
].map((j) => ({ ...j, id: job(j.n), apply_url: j.form_url, stage: j.held ? "held" : "queued" }));
// Settings > Auto Apply as /autofill/me hands it over; off (an older server) until the Submit for me check.
let autoApply = null;
const byId = new Map(JOBS.map((j) => [j.id, j]));

const seen = [];
const fills = () => seen.filter((s) => s.method === "PUT" && s.url.endsWith("/fill")).map((s) => ({ jobId: s.url.split("/")[4], ...JSON.parse(s.body) }));
const finishes = () => seen.filter((s) => s.method === "POST" && s.url.endsWith("/finish")).map((s) => ({ jobId: s.url.split("/")[4], ...JSON.parse(s.body) }));
const notices = () => seen.filter((s) => s.url === `/applicants/${APPLICANT}/gmail/notify`).map((s) => JSON.parse(s.body));
const lastFill = (id) => fills().filter((f) => f.jobId === id).at(-1);

function json(res, code, body) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function application(j) {
  return {
    job_id: j.id, stage: j.stage,
    job: { id: j.id, title: j.title, company: j.company, apply_url: j.apply_url, form_url: j.form_url },
  };
}

const api = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const auth = req.headers.authorization || "";
    seen.push({ method: req.method, url: req.url, auth, body });
    const data = sampleData();
    const url = new URL(req.url, "http://x");
    if (url.pathname === "/autofill/config") return json(res, 200, { service: "workit-autofill", version: 1, web_url: WEB, sign_in: ["password"] });
    if (url.pathname === "/autofill/session" && req.method === "POST") {
      const { email, password } = JSON.parse(body);
      if (email === "sam@example.com" && password === "correct horse") {
        return json(res, 200, { access_token: "access-1", refresh_token: "refresh-1", expires_at: Math.floor(Date.now() / 1000) + 3600, email });
      }
      return json(res, 401, { detail: "Wrong email or password." });
    }
    if (auth !== "Bearer access-1") return json(res, 401, { detail: "Not authenticated." });
    if (url.pathname === "/autofill/me") return json(res, 200, autoApply ? { ...data, auto_apply: autoApply } : data);
    if (url.pathname === `/autofill/resumes/uploaded/${data.resume.id}/file`) {
      res.writeHead(200, { "Content-Type": "application/pdf" });
      return res.end(PDF);
    }
    if (url.pathname === "/autofill/resumes") {
      const starred = { kind: "uploaded", id: data.resume.id, name: data.resume.filename, starred: true, tailored_here: false, view_url: `${WEB}/resumes/uploaded/${data.resume.id}` };
      return json(res, 200, { resumes: [starred], picked: starred, job_posting_id: null });
    }
    if (url.pathname === "/autofill/ats-score") return json(res, 404, { detail: "Not Found" });
    if (url.pathname === "/site-accounts/sign-in") return json(res, 200, []);
    if (url.pathname === "/jobs/added-by-link") return json(res, 200, { job_id: "00000000-0000-4000-8000-0000000000bb", stage: "saved" });
    if (url.pathname === "/jobs/00000000-0000-4000-8000-0000000000bb/applied") return json(res, 200, { applied_at: "2026-12-13T00:00:00Z", sent_resume_id: null });

    // Auto Apply, as backend/app/routers/auto_apply.py and gmail.py answer.
    const base = `/applicants/${APPLICANT}`;
    if (url.pathname === `${base}/gmail/notify` && req.method === "POST") return json(res, 200, { sent: true });
    if (url.pathname === `${base}/applications/next` && req.method === "GET") {
      const skip = url.searchParams.getAll("skip");
      const only = url.searchParams.getAll("only");
      const next = JOBS.find((j) => !skip.includes(j.id) && (only.length
        ? only.includes(j.id) && (j.stage === "queued" || j.stage === "needs_you")
        : j.stage === "queued"));
      return json(res, 200, next ? application(next) : null);
    }
    if (req.method === "PUT" && new RegExp(`^${base}/applications/[0-9a-f-]{36}/sent$`).test(url.pathname)) {
      res.writeHead(204);
      return res.end();
    }
    const one = new RegExp(`^${base}/applications/([0-9a-f-]{36})/(fill|finish)$`).exec(url.pathname);
    const j = one && byId.get(one[1]);
    if (j && one[2] === "fill" && req.method === "PUT") {
      if (j.stage !== "queued" && j.stage !== "needs_you") return json(res, 409, { detail: "Not queued." });
      const { state } = JSON.parse(body);
      j.stage = state === "ready" ? "queued" : "needs_you";
      return json(res, 200, { stage: j.stage });
    }
    if (j && one[2] === "finish" && req.method === "POST") {
      const { outcome } = JSON.parse(body);
      j.stage = { submitted: "applied", skipped: "skipped", failed: "failed", closed: "closed" }[outcome] || j.stage;
      return json(res, 200, application(j));
    }
    return json(res, 404, { detail: "Not Found" });
  });
});

/** The web app's own client (autofill-extension.ts), bundled for the stand-in page. */
async function webAppClient() {
  const esbuild = await import("esbuild");
  const lib = path.resolve(extensionDir, "../frontend/src/lib/autofill-extension.ts");
  const out = await esbuild.build({
    stdin: { contents: `import * as lib from ${JSON.stringify(lib)}; window.webApp = lib;`, resolveDir: extensionDir, loader: "js" },
    bundle: true,
    write: false,
    format: "iife",
    nodePaths: [path.join(extensionDir, "node_modules")],
    define: { "process.env.NODE_ENV": '"production"', "process.env.NEXT_PUBLIC_EXTENSION_INSTALL_URL": '""' },
    logLevel: "silent",
  });
  return out.outputFiles[0].text;
}

/** A raw request through the bridge, for what the client doesn't export (run/status). */
const RAW = `window.hl = (message, ms = 5000) => new Promise((resolve) => {
  const id = "raw-" + Math.random();
  const t = setTimeout(() => { removeEventListener("message", on); resolve(undefined); }, ms);
  function on(e) {
    if (e.source !== window || e.origin !== location.origin) return;
    if (e.data && e.data.hireloop === "reply" && e.data.id === id) { clearTimeout(t); removeEventListener("message", on); resolve(e.data.answer); }
  }
  addEventListener("message", on);
  postMessage({ hireloop: "request", id, message }, location.origin);
});`;

const client = await webAppClient();
const web = http.createServer((req, res) => {
  if (new URL(req.url, "http://x").pathname !== "/auto-apply") {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
  res.end(`<!doctype html><html><head><title>Auto Apply - HireLoop</title></head><body><h1>Auto Apply</h1>
<script>${client}</script><script>${RAW}</script></body></html>`);
});

await new Promise((r) => api.listen(API_PORT, "127.0.0.1", r));
await new Promise((r) => web.listen(WEB_PORT, "localhost", r));
const pages = await servePages({ port: PAGE_PORT });

// The test copy grants both local hosts at install: the real extension asks
// for the server's host and for job sites at runtime, prompts a test can't answer.
// "https://*/*" is Auto Apply's own permission (the side panel's Allow); no
// https site is opened here.
const { work, copy } = testCopy(["http://localhost/*", "http://127.0.0.1/*", "https://*/*"]);
const { context, worker, extensionId } = await launch(copy, work);
const { check, failures } = checker();

/** Waits up to `ms` for `fn` to come true, polling. */
async function until(fn, ms = 30000, what = "condition") {
  const end = Date.now() + ms;
  for (;;) {
    const v = await fn();
    if (v) return v;
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise((r) => setTimeout(r, 250));
  }
}

const pageOf = (url) => context.pages().find((p) => p.url().startsWith(url));

try {
  console.log(`# extension ${extensionId} loaded`);
  const popup = await context.newPage();
  popup.on("pageerror", (e) => console.log(`# popup error: ${e.message}`));
  await popup.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);

  await check("signs in through the side panel", async () => {
    await popup.waitForSelector("#connect:not([hidden])", { timeout: 10000 });
    await popup.click("#server-settings");
    await popup.fill("#api-url", `http://localhost:${API_PORT}`);
    await popup.click("#connect-form button[type=submit]");
    await popup.waitForSelector("#sign-in:not([hidden])", { timeout: 10000 });
    await popup.fill("#email", "sam@example.com");
    await popup.fill("#password", "correct horse");
    await popup.click("#sign-in-form button[type=submit]");
    await popup.waitForSelector("#ready:not([hidden])", { timeout: 10000 });
  });

  await check("the side panel says Auto Apply is on and links to the web app", async () => {
    if ((await popup.textContent("#settings")).trim() === "Settings") await popup.click("#settings");
    await popup.waitForSelector("#auto-apply-link:not([hidden])", { timeout: 5000 });
    assert.equal(await popup.isChecked("#auto-apply-on"), true, "Auto Apply is ticked once job sites are allowed");
    assert.equal(await popup.getAttribute("#auto-apply-link", "href"), `${WEB}/auto-apply`);
  });

  await check("Settings at 360px, Auto Apply on and off, and the permission rules of its checkbox", async () => {
    await popup.setViewportSize({ width: 360, height: 800 });
    await popup.screenshot({ path: path.join(work, "settings-on.png") });
    await popup.focus("#auto-apply-on");
    await popup.keyboard.press("Tab");
    await popup.keyboard.press("Shift+Tab");
    await popup.screenshot({ path: path.join(work, "settings-focus.png") });
    await popup.evaluate(() => {
      window.removed = [];
      chrome.permissions.remove = async (p) => { window.removed.push(...p.origins); return true; };
      chrome.permissions.request = async () => false;
    });
    await popup.uncheck("#auto-apply-on");
    await popup.waitForFunction(() => window.removed.length >= 1);
    const server = "http://localhost/*";
    const removed = await popup.evaluate(() => window.removed);
    assert.ok(removed.includes("https://*/*"), "unticking gives back the job sites");
    assert.ok(!removed.includes(server), "the server's own permission is kept");
    await popup.waitForSelector("#auto-apply-on:checked", { timeout: 5000 });
    await popup.evaluate(() => { document.getElementById("auto-apply-on").checked = false; });
    await popup.screenshot({ path: path.join(work, "settings-off.png") });
    await popup.check("#auto-apply-on", { force: true }).catch(() => {});
    await popup.waitForFunction(() => !document.getElementById("auto-apply-on").checked, null, { timeout: 5000 });
    assert.match(await popup.textContent("#message"), /Auto Apply needs to fill the job sites/);
    await popup.reload();
    await popup.waitForSelector("#ready:not([hidden])");
  });

  const app = await context.newPage();
  app.on("pageerror", (e) => console.log(`# web app error: ${e.message}`));
  await app.goto(`${WEB}/auto-apply`);

  await check("the web app finds the extension, signed in", async () => {
    const pong = await until(() => app.evaluate(() => window.hl({ type: "ping" }, 1500)), 10000, "a ping answer");
    assert.equal(pong.ok, true);
    assert.equal(pong.installed, true);
    assert.equal(pong.signedIn, true);
    const state = await app.evaluate(() => window.webApp.extensionState());
    assert.equal(state.installed, true);
    assert.equal(state.signedIn, true);
  });

  await check("a page on another site gets no answer from the extension", async () => {
    const other = await context.newPage();
    await other.goto(`${PAGES}/generic.html`);
    await other.evaluate(RAW);
    assert.equal(await other.evaluate(() => window.hl({ type: "ping" }, 2000)), undefined);
    assert.equal(await other.evaluate(() => window.hl({ type: "run/open" }, 2000)), undefined);
    await other.close();
    assert.equal(finishes().length + fills().length, 0, "nothing reached the queue");
  });

  let first;
  await check("Start opens five queued jobs in tabs and fails the one with no web address", async () => {
    first = await app.evaluate(() => window.webApp.openNextApplication());
    assert.equal(first.opened, true, JSON.stringify(first));
    assert.equal(first.fill, "started");
    assert.deepEqual(first.jobIds, [job(2), job(3), job(4), job(5), job(6)]);
    assert.deepEqual(finishes(), [{ jobId: job(1), outcome: "failed" }]);
    for (const n of [2, 3, 4, 5, 6]) await until(() => pageOf(byId.get(job(n)).form_url), 10000, `job ${n}'s tab`);
    assert.equal(await app.evaluate(() => document.visibilityState), "visible", "the tabs open in the background");
  });

  await check("each tab fills and reports Ready or Needs you to the server", async () => {
    for (const n of [2, 3, 4, 5, 6]) await until(() => lastFill(job(n)), 60000, `job ${n}'s fill state`);
    const status = await app.evaluate(() => window.hl({ type: "run/status" }));
    assert.equal(status.ok, true);
    for (const n of [2, 3, 4, 5, 6]) {
      const state = lastFill(job(n)).state;
      assert.ok(["ready", "needs_you"].includes(state), `job ${n}: ${state}`);
      assert.equal(status.jobs.find((t) => t.jobId === job(n)).state, state, `job ${n}'s tab shows what the server was told`);
    }
    for (const { ticked = [], ...f } of fills()) {
      assert.deepEqual(Object.keys(f).sort(), ["jobId", "state"], "the fill route takes only the state and the ticked boxes");
      assert.ok(ticked.every((label) => typeof label === "string"), "each ticked box is its label");
    }
    console.log(`# fill states: ${[2, 3, 4, 5, 6].map((n) => `${byId.get(job(n)).form_url.split("/").pop()}=${lastFill(job(n)).state}`).join(" ")}`);
  });

  await check("the fills put the profile into the forms", async () => {
    const gh = pageOf(byId.get(job(2)).form_url);
    assert.equal(await gh.inputValue("#first_name"), sampleData().profile.first_name);
    const wd = pageOf(byId.get(job(4)).form_url);
    assert.equal(await wd.inputValue("#legalNameSection_firstName"), sampleData().profile.first_name);
  });

  await check("Workday: after the applicant's Save and Continue, the next step fills itself", async () => {
    const wd = pageOf(byId.get(job(4)).form_url);
    await wd.bringToFront();
    await workdayNext(wd);
    await until(() => wd.evaluate(() => document.getElementById("jobTitle")?.value), 20000, "step 2's job title");
    assert.equal(await wd.evaluate(() => window.__workday.submitted), false);
    const status = await app.evaluate(() => window.hl({ type: "run/status" }));
    assert.ok(["ready", "needs_you"].includes(status.jobs.find((t) => t.jobId === job(4)).state));
  });

  await check("the applicant's own submit marks the job applied, once", async () => {
    const page = pageOf(byId.get(job(6)).form_url);
    await page.bringToFront();
    const before = notices().length;
    await page.click("button[type=submit]");
    await page.waitForSelector("text=Thank you for applying");
    await until(() => finishes().some((f) => f.jobId === job(6)), 15000, "the submitted finish");
    await page.waitForTimeout(1500);
    assert.deepEqual(finishes().filter((f) => f.jobId === job(6)), [{ jobId: job(6), outcome: "submitted" }]);
    const status = await app.evaluate(() => window.hl({ type: "run/status" }));
    assert.equal(status.jobs.find((t) => t.jobId === job(6)).state, "applied");
    assert.equal(notices().length, before, "the server sends the Submitted email for a queue job; the extension doesn't add one");
    assert.equal(seen.filter((s) => s.url.endsWith("/applied")).length, 0, "a queue job isn't tracked a second time");
    assert.equal(seen.some((s) => s.url === "/jobs/added-by-link"), false, "a queue tab is never reported as started");
    const sent = seen.filter((s) => s.method === "PUT" && s.url === `/applicants/${APPLICANT}/applications/${job(6)}/sent` && !JSON.parse(s.body).draft);
    assert.equal(sent.length, 1, "the answers are saved once, after the finish");
    assert.ok(JSON.parse(sent[0].body).answers.some((a) => a.question === "Email"));
  });

  await check("the queue's tabs sit in one group named HireLoop", async () => {
    const groups = await worker.evaluate(async () => {
      const grouped = (await chrome.tabs.query({})).filter((t) => t.groupId >= 0);
      const ids = [...new Set(grouped.map((t) => t.groupId))];
      return Promise.all(ids.map(async (id) => ({ title: (await chrome.tabGroups.get(id)).title, tabs: grouped.filter((t) => t.groupId === id).length })));
    });
    assert.equal(groups.length, 1);
    assert.equal(groups[0].title, "HireLoop");
    assert.ok(groups[0].tabs >= 2);
  });

  await check("Show switches to a job's tab", async () => {
    assert.equal(await app.evaluate((id) => window.webApp.showRunTab(id), job(3)), true);
    const active = await worker.evaluate(async () => (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0].url);
    assert.equal(active, byId.get(job(3)).form_url);
  });

  await check("Remove closes a job's tab without counting it as closed by the applicant", async () => {
    assert.equal(await app.evaluate((id) => window.webApp.closeRunTab(id), job(5)), true);
    byId.get(job(5)).stage = "removed"; // what the web app's Remove does on the server
    await until(async () => !pageOf(byId.get(job(5)).form_url), 5000, "the tab to close");
    const status = await app.evaluate(() => window.hl({ type: "run/status" }));
    assert.equal(status.jobIds.includes(job(5)), false);
    assert.equal(status.closed.includes(job(5)), false);
  });

  await check("a tab the applicant closes shows as Tab Closed", async () => {
    await pageOf(byId.get(job(3)).form_url).close();
    const status = await until(async () => {
      const s = await app.evaluate(() => window.hl({ type: "run/status" }));
      return s.closed.includes(job(3)) && s;
    }, 5000, "the closed list");
    assert.equal(status.jobIds.includes(job(3)), false);
  });

  await check("Start again tops up the free tabs and fails a page that won't load", async () => {
    const reopenThree = byId.get(job(3)).stage === "queued";
    const again = await app.evaluate(() => window.webApp.openNextApplication());
    assert.equal(again.opened, true, JSON.stringify(again));
    assert.equal(again.fill, "started");
    // Three free tabs (2 and 4 are still open), filled from the queue in order;
    // the page that won't load holds its tab until it fails.
    const added = [...(reopenThree ? [job(3)] : []), job(7), job(8), job(9)].slice(0, 3);
    assert.deepEqual([...again.jobIds].sort(), [job(2), job(4), ...added].sort());
    const status = await until(async () => {
      const s = await app.evaluate(() => window.hl({ type: "run/status" }));
      return s.jobs.find((t) => t.jobId === job(8))?.reason === "site_down" && s;
    }, 30000, "the unreachable job to say the site is down");
    assert.equal(status.jobs.find((t) => t.jobId === job(8)).state, "needs_you");
    assert.equal(finishes().some((f) => f.jobId === job(8)), false, "it stays queued");
    for (const id of added.filter((id) => id !== job(8))) await until(() => lastFill(id), 60000, `${id}'s fill state`);
    if (!added.includes(job(9))) {
      const more = await app.evaluate(() => window.webApp.openNextApplication());
      assert.ok(more.opened && more.jobIds.includes(job(9)), "the site_down tab holds no slot: Start opens the next job");
      assert.ok(more.jobIds.includes(job(8)), "and keeps the site_down tab");
    }
  });

  await check("a picked job whose tab was closed opens again", async () => {
    const status = await app.evaluate(() => window.hl({ type: "run/status" }));
    if (status.jobIds.includes(job(3))) return; // it came back with the queue
    await app.evaluate((id) => window.webApp.closeRunTab(id), job(9));
    const picked = await app.evaluate((id) => window.webApp.openNextApplication([id]), job(3));
    assert.equal(picked.opened, true, JSON.stringify(picked));
    assert.ok(picked.jobIds.includes(job(3)));
    const after = await app.evaluate(() => window.hl({ type: "run/status" }));
    assert.equal(after.closed.includes(job(3)), false, "no longer Tab Closed");
  });

  await check("outside the queue, a tracked submit asks the server for a Submitted email", async () => {
    const page = await context.newPage();
    await page.goto(`${PAGES}/submit-full-page.html?direct`);
    const tabId = await worker.evaluate(async (u) => (await chrome.tabs.query({ url: u }))[0].id, page.url());
    await worker.evaluate((id) => self.inject(id), tabId);
    await page.waitForTimeout(1500);
    const before = notices().length;
    await page.click("button[type=submit]");
    await page.waitForURL(/submit-done\.html/);
    await until(() => notices().length > before, 15000, "the notice");
    assert.deepEqual(notices().at(-1), { kind: "submitted", title: "Data Intern", company: notices().at(-1).company, link: `${PAGES}/submit-full-page.html?direct` });
    await page.close();
  });

  await check("the extension submitted nothing on its own", async () => {
    assert.deepEqual(pages.posts, [], "no form was posted to the job sites");
    const submittedFinishes = finishes().filter((f) => f.outcome === "submitted").map((f) => f.jobId);
    assert.deepEqual(submittedFinishes, [job(6)], "only the job the applicant submitted");
    const wd = pageOf(byId.get(job(4)).form_url);
    assert.equal(await wd.evaluate(() => window.__workday.submitted), false);
  });

  async function openPosting(n, form_url) {
    const j = { n, id: job(n), title: "Backend Intern", company: "Initech", form_url, apply_url: form_url, stage: "queued" };
    JOBS.push(j);
    byId.set(j.id, j);
    const status = await app.evaluate(() => window.hl({ type: "run/status" }));
    for (const id of status.jobIds) await app.evaluate((id) => window.webApp.closeRunTab(id), id);
    const opened = context.waitForEvent("page");
    assert.equal((await app.evaluate((id) => window.webApp.openNextApplication([id]), j.id)).opened, true);
    const page = await opened;
    await until(async () => (await tabOf(j.id))?.reason === "site_down", 30000, "the first load, before the test can answer it");
    await page.goto(form_url);
    return { ...j, page };
  }
  const tabOf = async (id) => (await app.evaluate(() => window.hl({ type: "run/status" }))).jobs.find((t) => t.jobId === id);

  await context.route("https://posting.jfh-test.example/**", (route) => {
    const at = new URL(route.request().url()).pathname;
    const body = at === "/apply"
      ? `<h1>Backend Intern</h1><form><label>First Name <input id="first_name" required></label></form>`
      : at === "/button"
        ? `<h1>Backend Intern</h1><p>About the job</p><div id="root"><button id="go">Apply for this job</button></div>
<script>document.getElementById("go").onclick = () => { document.getElementById("root").innerHTML = '<form><label>First Name <input id="first_name" required></label></form>'; };</script>`
        : `<h1>Backend Intern</h1><p>About the job</p><a href="/apply">Apply now</a>`;
    return route.fulfill({ contentType: "text/html; charset=utf-8", body: `<!doctype html><title>Backend Intern</title>${body}` });
  });

  await check("a posting with an Apply link is opened on its form and filled", async () => {
    const j = await openPosting(10, "https://posting.jfh-test.example/jobs/10");
    await until(() => lastFill(j.id)?.state === "ready", 60000, "the form's fill");
    const page = j.page;
    assert.equal(new URL(page.url()).pathname, "/apply", "the same tab followed the link");
    assert.equal(await page.inputValue("#first_name"), sampleData().profile.first_name);
  });

  await check("an Apply button is left to the applicant, and the form it draws is filled", async () => {
    const j = await openPosting(11, "https://posting.jfh-test.example/button");
    await until(async () => (await tabOf(j.id))?.reason === "press_apply", 60000, "the press_apply reason");
    const page = j.page;
    assert.equal(await page.locator("#first_name").count(), 0, "the button was not pressed");
    await page.bringToFront();
    await page.click("#go");
    await until(async () => (await page.inputValue("#first_name")) === sampleData().profile.first_name, 30000, "the redrawn form's fill");
    await until(async () => (await tabOf(j.id))?.state === "ready", 15000, "ready");
    assert.equal((await tabOf(j.id)).reason, undefined);
  });

  await check("with Submit for me on, a Ready job's form gets its terms box ticked and its Submit pressed", async () => {
    // Free every tab, then queue the one job with Submit for me and Tick terms boxes on.
    const open = await app.evaluate(() => window.hl({ type: "run/status" }));
    for (const t of open.jobs.filter((x) => ["filling", "ready", "needs_you"].includes(x.state))) await app.evaluate((id) => window.webApp.closeRunTab(id), t.jobId);
    autoApply = { submit_for_me: true, tick_terms: true, swipe_deck: false };
    byId.get(job(20)).stage = "queued";
    const r = await app.evaluate((id) => window.webApp.openNextApplication([id]), job(20));
    assert.equal(r.opened, true, JSON.stringify(r));
    await until(() => finishes().some((f) => f.jobId === job(20)), 60000, "the job to finish as submitted").catch(async (err) => {
      const { jobs } = await app.evaluate(() => window.hl({ type: "run/status" }));
      const form = pageOf(byId.get(job(20)).form_url);
      err.message += ` ${JSON.stringify({ fills: fills().filter((f) => f.jobId === job(20)), jobs, page: form && (await form.innerText("body")).slice(0, 1500) })}`;
      throw err;
    });
    assert.deepEqual(finishes().filter((f) => f.jobId === job(20)), [{ jobId: job(20), outcome: "submitted" }]);
    assert.deepEqual(fills().filter((f) => f.jobId === job(20)), [{ jobId: job(20), state: "ready", ticked: ["I agree to the privacy policy"] }]);
    const page = pageOf(byId.get(job(20)).form_url);
    if (page) await page.waitForSelector("text=Thank you for applying");
    assert.deepEqual(pages.posts, [], "the in-page form posted nothing to the site itself");
  });

  await check("signed out, Start says so and opens nothing", async () => {
    await popup.bringToFront();
    if ((await popup.textContent("#settings")).trim() === "Settings") await popup.click("#settings");
    await popup.click("#sign-out");
    await popup.waitForSelector("#sign-in:not([hidden])", { timeout: 10000 });
    const tabsBefore = context.pages().length;
    const r = await app.evaluate(() => window.webApp.openNextApplication());
    assert.deepEqual(r, { opened: false, reason: "signed_out" });
    assert.equal(context.pages().length, tabsBefore);
  });
} finally {
  await context.close();
  api.close();
  web.close();
  pages.close();
}

/** Answers what the applicant answers by hand on a Workday step, then Save and Continue (personas.mjs). */
async function workdayNext(page) {
  const step = await page.evaluate(() => window.__workday.step);
  await page.evaluate(() => {
    const v = window.__workday.values;
    document.querySelectorAll("#step input, #step textarea, #step button[aria-haspopup]").forEach((el) => {
      if (el.type === "radio") { if (!document.querySelector(`input[name="${el.name}"]:checked`)) { el.checked = true; v[el.name] = el.value; } return; }
      if (el.type === "checkbox") return;
      if (el.type === "file") { if (!v[el.id]) v[el.id] = "resume"; return; }
      if (el.tagName === "BUTTON") { if (!v[el.id]) { v[el.id] = "answered"; el.textContent = "answered"; } return; }
      if (!el.value) el.value = "answered";
      v[el.id] = el.value;
    });
  });
  await page.click("#next");
  await page.waitForFunction((s) => window.__workday.step === s + 1, step, { timeout: 5000 });
}

console.log(failures() ? `# ${failures()} failed` : "# all passed");
process.exit(failures() ? 1 : 0);
