// End-to-end check in a real Chromium: loads the unpacked extension, points
// it at a stand-in API (this file's own server, speaking the routes the
// extension uses), signs in through the popup, fills fixture pages, and
// checks the fields, the attached resume and the review panel. It never
// presses Submit; neither does the extension.
//
//   CHROME_PATH=/path/to/chromium node test/browser/run.mjs
//
// Branded Google Chrome no longer loads unpacked extensions from the command
// line; use Chromium or Chrome for Testing.
import { testCopy, launch } from "./harness.mjs";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const extensionDir = path.resolve(here, "../..");
const fixtures = path.resolve(here, "../fixtures");
const require = (await import("node:module")).createRequire(import.meta.url);
const { sampleData } = require("../helpers.js");

const API_PORT = 18765;
const PAGE_PORT = 18766;
const OTHER_RESUME = "00000000-0000-4000-8000-0000000000cc";
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const seen = [];
// The stand-in's saved job-site accounts, by host; one strong password.
const siteAccounts = new Map();
const sentStore = new Map();
const STRONG = "Qv7!tR2-mK9@xL4zWp8e";

function json(res, code, body) {
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

const api = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const auth = req.headers.authorization || "";
    seen.push({ method: req.method, url: req.url, auth, origin: req.headers.origin || "", body });
    const data = sampleData();
    const signedIn = auth === "Bearer access-1";
    if (req.url === "/autofill/config") return json(res, 200, { service: "workit-autofill", version: 1, web_url: "http://localhost:3000", sign_in: ["password"] });
    if (req.url === "/autofill/session" && req.method === "POST") {
      const { email, password } = JSON.parse(body);
      if (email === "sam@example.com" && password === "correct horse") {
        return json(res, 200, { access_token: "access-1", refresh_token: "refresh-1", expires_at: Math.floor(Date.now() / 1000) + 3600, email });
      }
      return json(res, 401, { detail: "Wrong email or password." });
    }
    if (!signedIn) return json(res, 401, { detail: "Not authenticated." });
    if (req.url === "/autofill/session/logout" && req.method === "POST") {
      res.writeHead(204);
      return res.end();
    }
    if (req.url === "/autofill/me" || req.url.startsWith("/autofill/me?")) {
      // As the server answers for the resume the form gets: the switched-to
      // one's own header details (docs/extension-resume.md).
      if (req.url.includes(`resume_id=${OTHER_RESUME}`)) {
        Object.assign(data.profile, { full_name: "Sam Q Seeker", first_name: "Samuel", last_name: "Seeker", contact_email: "samuel@resume.dev" });
        data.resume = { id: OTHER_RESUME, kind: "built", filename: "Data Resume.pdf", is_default: false };
        data.from_resume = ["name", "email"];
      }
      return json(res, 200, data);
    }
    if (req.url === `/autofill/resumes/uploaded/${data.resume.id}/file` || req.url === `/autofill/resumes/built/${OTHER_RESUME}/file`) {
      res.writeHead(200, { "Content-Type": "application/pdf" });
      return res.end(PDF);
    }
    if (req.url.startsWith("/autofill/resumes?")) {
      const starred = { kind: "uploaded", id: data.resume.id, name: data.resume.filename, starred: true, tailored_here: false, view_url: `http://localhost:3000/resumes/uploaded/${data.resume.id}` };
      const other = { kind: "built", id: OTHER_RESUME, name: "Data Resume", starred: false, tailored_here: false, view_url: `http://localhost:3000/resumes/${OTHER_RESUME}` };
      return json(res, 200, { resumes: [starred, other], picked: starred, job_posting_id: null });
    }
    if (req.url === "/autofill/ats-score" && req.method === "POST") {
      const sent = JSON.parse(body);
      return json(res, 200, {
        score: 74, resume_kind: sent.resume_kind || "uploaded", resume_id: sent.resume_id || data.resume.id,
        resume_name: sent.resume_id === OTHER_RESUME ? "Data Resume" : data.resume.filename,
        job_posting_id: null, job_title: sent.title, checks: [], keywords_from: "rules", refined: false, refine_note: null,
        keywords: [{ keyword: "Python", kind: "required", found: true }, { keyword: "Go", kind: "required", found: false }],
        suggestions: [{ priority: "high", text: "The posting asks for Go. If you have used it, name it in your skills.", by: "rules" }],
      });
    }
    if (req.url === "/autofill/claude/token") return json(res, 200, { has_token: false, expires_at: null, mcp_url: `http://localhost:${API_PORT}/mcp` });
    if (req.url === "/autofill/ai") return json(res, 200, { writer: "local", local: true, claude: false, drafts_left: 9 });
    if (req.url === "/autofill/draft") return json(res, 200, { answer: "At Acme I built a billing service in Python.", missing: [], placeholders: [], uses_left: 9 });
    if (req.url === "/site-accounts/for-page" && req.method === "POST") {
      const { url, label, login, max_length: max } = JSON.parse(body);
      const site = new URL(url).hostname;
      const had = siteAccounts.get(site);
      if (had) return json(res, 200, { account: had, created: false });
      const made = { id: `00000000-0000-4000-8000-00000000${String(siteAccounts.size + 1).padStart(4, "0")}`, site, label, login, sign_in_url: url,
        password: STRONG.slice(0, max || 20), created_at: "2026-12-10T00:00:00Z", updated_at: "2026-12-10T00:00:00Z", last_filled_at: null };
      siteAccounts.set(site, made);
      return json(res, 200, { account: made, created: true });
    }
    if (req.url === "/site-accounts/sign-in" && req.method === "POST") {
      const had = siteAccounts.get(new URL(JSON.parse(body).url).hostname);
      return json(res, 200, had ? [had] : []);
    }
    if (/^\/applicants\/[0-9a-f-]{36}\/applications\/[0-9a-f-]{36}\/sent$/.test(req.url)) {
      if (req.method === "PUT") {
        const kept = JSON.parse(body);
        if (kept.draft && sentStore.get(req.url) && !sentStore.get(req.url).draft) return json(res, 409, { detail: "Kept already." });
        sentStore.set(req.url, { ...kept, draft: kept.draft === true });
        res.writeHead(204);
        return res.end();
      }
      const kept = sentStore.get(req.url);
      return kept ? json(res, 200, { answers: kept.answers, sent_at: "2026-12-15T00:00:00Z", draft: kept.draft }) : json(res, 404, { detail: "Nothing kept." });
    }
    if (req.url === "/jobs/added-by-link") {
      const link = JSON.parse(body).url;
      let n = 0;
      for (const c of link) n = (n * 31 + c.charCodeAt(0)) % 0xffffffff;
      return json(res, 200, { job_id: `00000000-0000-4000-8000-${n.toString(16).padStart(12, "0")}`, stage: "saved" });
    }
    if (/^\/jobs\/[0-9a-f-]{36}\/applied$/.test(req.url) && req.method === "POST") {
      return json(res, 200, { applied_at: "2026-12-12T00:00:00Z", sent_resume_id: null });
    }
    return json(res, 404, { detail: "Not Found" });
  });
});

const pages = http.createServer((req, res) => {
  const name = path.basename(new URL(req.url, "http://x").pathname);
  const file = path.join(fixtures, name);
  if (!name.endsWith(".html") || !fs.existsSync(file)) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, { "Content-Type": "text/html" });
  res.end(fs.readFileSync(file));
});

await new Promise((r) => api.listen(API_PORT, "127.0.0.1", r));
await new Promise((r) => pages.listen(PAGE_PORT, "127.0.0.1", r));

// A copy of the extension whose test manifest grants the two local hosts at
// install. The real manifest asks for the server's host at runtime (a prompt
// a test can't answer) and enters pages through activeTab (a toolbar click a
// test can't make).
const { work, copy } = testCopy(["http://localhost/*", "http://127.0.0.1/*"], { openPanel: true });
const { context, worker, extensionId } = await launch(copy, work, { args: ["--enable-unsafe-extension-debugging"] });

let failures = 0;
async function check(name, fn) {
  try {
    await fn();
    console.log(`ok - ${name}`);
  } catch (err) {
    failures++;
    console.log(`not ok - ${name}\n  ${String(err && err.stack || err).split("\n").slice(0, 6).join("\n  ")}`);
  }
}

try {
  console.log(`# extension ${extensionId} loaded`);

  const popup = await context.newPage();
  popup.on("console", (m) => console.log(`# popup console: ${m.text()}`));
  popup.on("pageerror", (e) => console.log(`# popup error: ${e.message}`));
  await popup.setViewportSize({ width: 360, height: 720 });
  await popup.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
  console.log("# popup:", await popup.evaluate(() => ["connect", "sign-in", "ready"].map((id) => id + "=" + !document.getElementById(id).hidden).join(" ") + " msg=" + document.getElementById("message").textContent));

  await check("popup connects to the API address", async () => {
    await popup.waitForSelector("#connect:not([hidden])", { timeout: 10000 });
    await popup.click("#server-settings");
    await popup.fill("#api-url", `http://localhost:${API_PORT}`);
    await popup.click("#connect-form button[type=submit]");
    await popup.waitForSelector("#sign-in:not([hidden])", { timeout: 10000 });
  });

  await check("a wrong password is refused, the right one signs in", async () => {
    await popup.fill("#email", "sam@example.com");
    await popup.fill("#password", "nope");
    await popup.click("#sign-in-form button[type=submit]");
    await popup.waitForFunction(() => document.getElementById("message").textContent.includes("Wrong email or password"));
    await popup.fill("#password", "correct horse");
    await popup.click("#sign-in-form button[type=submit]");
    await popup.waitForSelector("#ready:not([hidden])", { timeout: 10000 });
    assert.equal(await popup.textContent("#who"), "sam@example.com");
    const stored = await worker.evaluate(() => chrome.storage.local.get(null));
    assert.equal(stored.refreshToken, undefined, "the refresh token isn't in storage content scripts can read");
    assert.equal(await worker.evaluate(() => readSecret("refreshToken")), "refresh-1");
    assert.equal(stored.accessToken, undefined, "the access token is kept in session storage only");
  });

  async function until(fn, what) {
    for (const end = Date.now() + 15000; Date.now() < end; await new Promise((r) => setTimeout(r, 100))) {
      if (await fn().catch(() => false)) return;
    }
    throw new Error(`timed out waiting for ${what}`);
  }

  async function fill(fixture) {
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${PAGE_PORT}/${fixture}`);
    const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0].id, page.url());
    await worker.evaluate((id) => self.inject(id), tabId);
    await popup.waitForSelector(`.review[data-tab="${tabId}"][data-frame="0"]`, { state: "attached", timeout: 15000 });
    assert.equal(await page.locator("#jfh-panel-host").count(), 0, "the form has no overlay");
    await page.waitForTimeout(300);
    return page;
  }

  await check("closing the panel and opening it again shows the same review", async () => {
    const page = await fill("greenhouse-like.html?reopen");
    await page.bringToFront();
    const read = () => popup.evaluate(() => {
      const shown = document.querySelector(".review:not([hidden])");
      return { id: shown?.dataset.review, chips: [...(shown?.querySelector("#jfh-panel-host")?.shadowRoot.querySelectorAll(".chip") || [])].map((c) => c.textContent) };
    });
    await until(async () => Boolean((await read()).id), "the review");
    const before = await read();
    await popup.goto("about:blank");
    await page.waitForTimeout(500);
    assert.ok(await page.locator("[data-jfh]").count(), "the fields stay marked");
    await popup.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
    await page.bringToFront();
    await until(async () => Boolean((await read()).id), "the review again");
    assert.deepEqual(await read(), before);
    await page.close();
    await popup.bringToFront();
  });

  await check("a failed fill gives back an enabled Fill button", async () => {
    const page = await context.newPage();
    await page.goto("chrome://version/");
    await page.bringToFront();
    await popup.waitForTimeout(500);
    const button = popup.locator(".review:not([hidden]) .act button.primary");
    await popup.waitForFunction(() => /Allow HireLoop on job sites/.test(document.querySelector(".review:not([hidden]) #jfh-panel-host")?.shadowRoot.textContent || ""));
    await popup.screenshot({ path: path.join(work, "no-address.png") });
    await popup.evaluate(() => { chrome.permissions.request = async () => false; });
    await button.click();
    await popup.waitForFunction(() => /Can't fill this page/.test(document.getElementById("message").textContent));
    await popup.waitForFunction(() => {
      const b = document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot.querySelector(".act button.primary");
      return !b.disabled && b.textContent === "Fill";
    });
    await page.close();
    await popup.bringToFront();
  });

  await check("Filling… survives a tab switch and ends when the fill ends", async () => {
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${PAGE_PORT}/no-form.html`);
    await page.bringToFront();
    const button = popup.locator(".review:not([hidden]) .act button.primary");
    await popup.waitForFunction(() => /Open a job to fill it/.test(document.querySelector(".review:not([hidden]) #jfh-panel-host")?.shadowRoot.textContent || ""));
    await button.click();
    await popup.waitForFunction(() => document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot.querySelector(".act button.primary").textContent === "Filling…");
    const other = await context.newPage();
    await other.goto("chrome://version/");
    await other.bringToFront();
    await popup.waitForTimeout(500);
    await page.bringToFront();
    await popup.waitForTimeout(500);
    assert.equal(await button.textContent(), "Filling…", "the state is back after switching tabs");
    assert.equal(await button.isDisabled(), true);
    await popup.waitForFunction(() => {
      const b = document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot.querySelector(".act button.primary");
      return !b.disabled && b.textContent === "Fill again";
    }, null, { timeout: 25000 });
    await other.close();
    await page.close();
    await popup.bringToFront();
  });

  await check("Cancel shows after 5 seconds of a slow fill and stops it", async () => {
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${PAGE_PORT}/no-form.html`);
    await page.bringToFront();
    const text = () => popup.evaluate(() => document.querySelector(".review:not([hidden]) #jfh-panel-host")?.shadowRoot.querySelector(".act .mainrow")?.innerText || "");
    const state = () => popup.evaluate(() => {
      const s = document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot;
      const main = s.querySelector(".act button.primary");
      const cancel = s.querySelector(".act .quiet");
      return { main: main.textContent, disabled: main.disabled, cancel: !cancel.hidden, top: main.getBoundingClientRect().top, h: cancel.getBoundingClientRect().height };
    });
    await popup.waitForFunction(() => /Open a job to fill it/.test(document.querySelector(".review:not([hidden]) #jfh-panel-host")?.shadowRoot.textContent || ""));
    const idle = await state();
    await popup.evaluate(() => document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot.querySelector(".act button.primary").click());
    await popup.waitForTimeout(1500);
    const early = await state();
    assert.equal(early.main, "Filling…");
    assert.equal(early.cancel, false, "no Cancel in the first seconds");
    await popup.waitForFunction(() => !document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot.querySelector(".act .quiet").hidden, null, { timeout: 8000 });
    const late = await state();
    assert.equal(late.disabled, true);
    assert.ok(late.h >= 44, "Cancel is at least 44px high");
    assert.equal(Math.round(late.top), Math.round(idle.top), "the main button's top edge does not move");
    for (const width of [360, 320]) {
      await popup.setViewportSize({ width, height: 640 });
      await popup.screenshot({ path: path.join(work, `cancel-${width}.png`) });
    }
    await popup.setViewportSize({ width: 320, height: 550 });
    await popup.evaluate(() => document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot.querySelector(".act .quiet").click());
    assert.match(await text(), /Stopping…/);
    await popup.waitForFunction(() => {
      const b = document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot.querySelector(".act button.primary");
      return !b.disabled && /^Fill/.test(b.textContent);
    }, null, { timeout: 8000 });
    await page.close();
    await popup.bringToFront();
  });

  await check("the sidebar lists the questions and a real press of the page button answers one", async () => {
    await popup.screenshot({ path: path.join(work, "ready.png") });
    if ((await popup.textContent("#settings")).trim() === "Settings") await popup.click("#settings");
    assert.equal((await popup.locator("#tick-agreements").boundingBox()).width, 16);
    await popup.click("#settings");
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${PAGE_PORT}/greenhouse-like.html?sidebar`);
    await page.bringToFront();
    const review = popup.locator(".review:not([hidden])");
    const start = review.locator(".act button.primary");
    await start.waitFor();
    assert.equal((await start.textContent()).trim(), "Fill", "before a fill the one big button reads Fill");
    const before = await start.boundingBox();
    assert.ok(before.height >= 44 && before.width > 250, "Fill is one big button");
    await popup.screenshot({ path: path.join(work, "before-fill.png") });
    const wide = popup.viewportSize();
    await popup.setViewportSize({ width: 320, height: wide.height });
    await popup.screenshot({ path: path.join(work, "before-fill-320.png") });
    await popup.setViewportSize(wide);
    await start.click();
    await review.locator("button.chip.ask").waitFor({ timeout: 8000 });
    const after = await review.locator(".act button.primary").boundingBox();
    assert.equal(Math.round(after.y + after.height), Math.round(before.y + before.height), "the button stays where it was");
    await popup.screenshot({ path: path.join(work, "sidebar.png") });
    assert.equal(await page.locator("#jfh-panel-host").count(), 0);
    await review.locator(".chip.ask").click();
    assert.equal(await review.locator("textarea").count(), 0);
    assert.equal(await review.getByText("Draft answer", { exact: true }).count(), 0);
    assert.equal(await page.evaluate(() => document.getElementById("jfh-question-buttons").shadowRoot), null);
    await page.locator("#q_why").scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const box = await page.locator("#q_why").boundingBox();
    await page.screenshot({ path: path.join(work, "question-button.png") });
    await page.mouse.click(box.x + box.width - 20, box.y + box.height / 2);
    await page.waitForFunction(() => document.getElementById("q_why").value.includes("billing service"));
    assert.equal(await page.locator("#first_name").evaluate((el) => el.value), "Sam");
    const other = await context.newPage();
    await other.bringToFront();
    await popup.waitForSelector(".review:not([hidden]) .act button.primary");
    await page.bringToFront();
    await popup.setViewportSize({ width: 320, height: 550 });
    assert.equal(await popup.evaluate(() => document.documentElement.scrollWidth), 320);
    assert.equal(await review.getByText("End review").count(), 0, "a review has no End review button");
    const again = review.locator(".act button.primary");
    const foot = await again.boundingBox();
    assert.ok(foot.height >= 44 && foot.width > 250, "Fill again is one big button");
    await popup.screenshot({ path: path.join(work, "review-320.png") });
    await popup.setViewportSize({ width: 320, height: 300 });
    await popup.screenshot({ path: path.join(work, "review-short.png") });
    assert.ok((await again.boundingBox()).height >= 44, "the button keeps its size in a short window");
    await popup.setViewportSize({ width: 320, height: 550 });
    await again.click();
    await popup.waitForFunction(() => document.querySelector(".review:not([hidden]) #jfh-panel-host")?.shadowRoot.querySelector(".act button.primary")?.textContent === "Fill again" &&
      !document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot.querySelector(".act button.primary").disabled, null, { timeout: 15000 });
    await page.close();
    await other.close();
  });

  await check("greenhouse-like page: fields filled, resume attached, nothing submitted", async () => {
    const page = await fill("greenhouse-like.html");
    let submitted = false;
    page.on("request", (r) => { if (r.method() === "POST" && r.url().startsWith(`http://127.0.0.1:${PAGE_PORT}`)) submitted = true; });
    const v = (id) => page.$eval(`#${id}`, (el) => el.value);
    assert.equal(await v("first_name"), "Sam");
    assert.equal(await v("last_name"), "Seeker");
    assert.equal(await v("email"), "sam@example.com");
    assert.equal(await v("q_sponsor"), "0");
    assert.equal(await v("race"), "2");
    assert.equal(await v("q_why"), "");
    assert.equal(await page.$eval("#consent", (el) => el.checked), true);
    const file = await page.$eval("#resume", (el) => el.files.length ? { name: el.files[0].name, size: el.files[0].size, type: el.files[0].type } : null);
    assert.deepEqual(file, { name: "Sam_Seeker_Resume.pdf", size: PDF.length, type: "application/pdf" });
    assert.equal(await page.$eval("#first_name", (el) => el.getAttribute("data-jfh")), "filled");
    await page.waitForTimeout(300);
    assert.equal(submitted, false);
    await page.screenshot({ path: path.join(work, "greenhouse-like.png"), fullPage: false });
    console.log(`# screenshot: ${path.join(work, "greenhouse-like.png")}`);
  });

  await check("the panel's resume switch attaches the other resume and scores it", async () => {
    const page = await fill("greenhouse-like.html?resume-switch");
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(work, "resume-box.png"), fullPage: false });
    console.log(`# screenshot: ${path.join(work, "resume-box.png")}`);
    const scored = seen.filter((s) => s.url === "/autofill/ats-score");
    assert.ok(scored.length >= 1, "the panel scored the resume");
    assert.equal(JSON.parse(scored.at(-1).body).page_url, page.url(), "the page's address, from Chrome");
    await page.bringToFront();
    await popup.locator(".review:not([hidden]) select").selectOption("1");
    await page.waitForFunction(() => document.getElementById("first_name").value === "Samuel");
    const name = await page.$eval("#resume", (el) => (el.files.length ? el.files[0].name : null));
    assert.equal(name, "Data Resume.pdf");
    assert.equal(await page.$eval("#first_name", (el) => el.value), "Samuel", "the fill follows the switched-to resume");
    assert.equal(await page.$eval("#email", (el) => el.value), "samuel@resume.dev");
    const me = seen.filter((x) => x.url.startsWith("/autofill/me?")).at(-1);
    assert.match(me.url, new RegExp(`resume_kind=built&resume_id=${OTHER_RESUME}`));
    assert.match(me.url, /page_url=http%3A%2F%2F127\.0\.0\.1/);
  });

  await check("View opens the selected resume's PDF in a new tab, not the web app", async () => {
    const before = seen.filter((x) => x.url === `/autofill/resumes/built/${OTHER_RESUME}/file`).length;
    await context.pages().find((p) => p.url().endsWith("?resume-switch")).bringToFront();
    const opened = context.waitForEvent("page", { timeout: 10000 });
    await popup.locator(".review:not([hidden]) button.view").click();
    const tab = await opened;
    await tab.waitForURL(/^blob:chrome-extension:\/\//, { timeout: 10000 });
    assert.ok(tab.url().startsWith(`blob:chrome-extension://${extensionId}/`));
    const sent = seen.filter((x) => x.url === `/autofill/resumes/built/${OTHER_RESUME}/file`);
    assert.equal(sent.length, before + 1, "the worker read the switched-to resume's file");
    assert.equal(sent.at(-1).auth, "Bearer access-1", "with the extension's own sign-in");
    const bytes = await tab.evaluate(async () => Array.from(new Uint8Array(await (await fetch(location.href)).arrayBuffer()).slice(0, 5)));
    assert.deepEqual(bytes, Array.from(PDF.subarray(0, 5)));
    assert.ok(context.pages().every((p) => !p.url().includes("localhost:3000")), "no web app page");
    await tab.close();
  });

  await check("workday-like step: listbox picked, next step left to the applicant", async () => {
    const page = await fill("workday-like.html");
    assert.equal(await page.$eval("#input-1", (el) => el.value), "Sam");
    assert.equal(await page.$eval("#state-btn", (el) => el.textContent), "New York");
    assert.equal(await page.$eval("[data-automation-id=file-upload-input-ref]", (el) => el.files.length), 1);
  });

  await check("workday apply flow: panels, prompts and dates filled; each next step fills itself; never moved on", async () => {
    const page = await fill("workday-apply.html");
    const W = () => page.evaluate(() => ({ step: window.__workday.step, presses: window.__workday.presses, submitted: window.__workday.submitted }));
    const vals = () => page.evaluate(() => JSON.parse(JSON.stringify(window.__workday.values)));
    const pills = (id) => page.$$eval(`[id="${id}"]`, (els) => Array.from(els[0].closest("[data-automation-id=multiSelectContainer]").querySelectorAll("[data-automation-id=selectedItem]")).map((p) => p.title));
    // Plays the applicant: presses Save and Continue (through Workday's
    // click_filter, as a mouse does) and waits for the helper to fill the
    // next step by itself.
    const next = async (want, firstId) => {
      await page.click("#next-filter");
      await page.waitForFunction((w) => window.__workday.step === w, want, { timeout: 5000 }).catch(async () => {
        throw new Error(`still on step ${(await W()).step}: ${await page.textContent("#errors")}`);
      });
      await page.waitForFunction((id) => { const el = document.getElementById(id); return el && el.getAttribute("data-jfh"); }, firstId, { timeout: 15000 });
      await page.waitForTimeout(800);
    };

    let v = await vals();
    assert.equal(v["name--legalName--firstName"], "Sam");
    assert.equal(v["address--countryRegion"], "New York");
    assert.equal(v["phoneNumber--phoneNumber"], "631-555-0100");
    assert.deepEqual(await pills("phoneNumber--countryPhoneCode"), ["United States of America (+1)"]);
    assert.equal(await page.getAttribute("[id='source--source']", "data-jfh"), "filled");
    assert.deepEqual(await pills("source--source"), ["LinkedIn"]);
    await page.check("#candidateIsPreviousWorker-1");
    await page.click("[id='phoneNumber--phoneType']");
    await page.click("[data-automation-label='Mobile']");
    await next(1, "skills--skills");

    // My Experience, filled with no second press of Fill.
    await page.waitForFunction(() => document.querySelectorAll("[id$='--jobTitle']").length === 2 && document.querySelector("[id$='--jobTitle']").value, null, { timeout: 15000 });
    v = await vals();
    const job = Object.keys(v).filter((k) => /^workExperience-\d+--jobTitle$/.test(k)).map((k) => k.replace("jobTitle", ""));
    assert.deepEqual(job.map((p) => v[`${p}jobTitle`]), ["Software Intern", "Tutor"]);
    assert.deepEqual(job.map((p) => v[`${p}companyName`]), ["Acme", "Library"]);
    assert.equal(v[`${job[0]}currentlyWorkHere`], true);
    assert.equal(v[`${job[0]}startDate`], "06/2025");
    assert.equal(v[`${job[1]}startDate`], "01/2023");
    assert.equal(v[`${job[1]}endDate`], "05/2024");
    const edu = Object.keys(v).find((k) => /^education-\d+--degree$/.test(k)).replace("degree", "");
    assert.deepEqual(v[`${edu}school`], ["Stony Brook University"]);
    assert.equal(v[`${edu}degree`], "Bachelor's Degree");
    assert.deepEqual(v[`${edu}fieldOfStudy`], ["Computer Science"]);
    assert.equal(v[`${edu}lastYearAttended`], "2027");
    assert.deepEqual(v["skills--skills"], ["Python", "SQL"]);
    assert.equal(v["resumeAttachments--attachments"], "Sam_Seeker_Resume.pdf");
    assert.equal(v["socialNetworkAccounts--linkedInAccount"], "https://www.linkedin.com/in/sam-seeker-made-up-test-applicant");
    assert.equal((await W()).presses, 1);
    await page.screenshot({ path: path.join(work, "workday-apply-experience.png"), fullPage: true });
    console.log(`# screenshot: ${path.join(work, "workday-apply-experience.png")}`);
    await next(2, "primaryQuestionnaire--q1");

    v = await vals();
    assert.equal(v["primaryQuestionnaire--q1"], "Yes");
    assert.equal(v["primaryQuestionnaire--q2"], "No");
    await page.click("[id='primaryQuestionnaire--q4']");
    await page.click("[data-automation-id=activeListContainer] [data-automation-label='Yes']");
    await page.fill("[id='primaryQuestionnaire--q5']", "I like platforms.");
    await next(3, "personalInfoUS--ethnicity");

    v = await vals();
    assert.equal(v["personalInfoUS--ethnicity"], "Asian (Not Hispanic or Latino) (United States of America)");
    assert.equal(await page.isChecked("[id='termsAndConditions--acceptTermsAndAgreements']"), true, "a terms box is ticked");
    await next(4, "selfIdentifiedDisabilityData--name");

    v = await vals();
    assert.equal(v["selfIdentifiedDisabilityData--name"], "Sam Seeker");
    assert.match(v["selfIdentifiedDisabilityData--dateSignedOn"], /^\d\d\/\d\d\/\d{4}$/);
    assert.equal(v.disabilityStatus, "No, I do not have a disability and have not had one in the past");
    await page.click("#next-filter");
    await page.waitForFunction(() => window.__workday.step === 5, null, { timeout: 5000 });
    await page.waitForTimeout(1500);
    assert.deepEqual(await W(), { step: 5, presses: 5, submitted: false }, "the helper pressed nothing; Submit is the applicant's");
  });

  await check("smartrecruiters-like page: shadow-root fields filled", async () => {
    const page = await fill("smartrecruiters-like.html");
    const value = (f) => page.$eval(`[data-field=${f}]`, (el) => el.shadowRoot.querySelector("input").value);
    assert.equal(await value("first-name"), "Sam");
    assert.equal(await value("confirm-email"), "sam@example.com");
  });

  await check("workday create account: email and a saved strong password typed, nothing pressed", async () => {
    const page = await fill("workday-create-account.html");
    let posted = false;
    page.on("request", (r) => { if (r.method() === "POST" && r.url().startsWith(`http://127.0.0.1:${PAGE_PORT}`)) posted = true; });
    const v = (id) => page.$eval(`#${id}`, (el) => el.value);
    assert.equal(await v("wd-email"), "sam@example.com");
    assert.equal(await v("wd-pw"), STRONG);
    assert.equal(await v("wd-pw2"), STRONG);
    assert.equal(await page.$eval("#wd-terms", (el) => el.checked), true);
    assert.equal(await v("wd-captcha"), "");
    assert.equal(await page.$eval("#wd-pw", (el) => el.getAttribute("data-jfh")), "filled");
    const call = seen.find((x) => x.url === "/site-accounts/for-page");
    const sent = JSON.parse(call.body);
    assert.equal(sent.url, page.url(), "the site comes from Chrome's sender, the page's own address");
    assert.equal(sent.login, "sam@example.com");
    assert.equal(sent.label, "", "no company on a bare page; the server names it by host");
    await page.waitForTimeout(300);
    assert.equal(posted, false);
    await page.screenshot({ path: path.join(work, "workday-create-account.png") });
    console.log(`# screenshot: ${path.join(work, "workday-create-account.png")}`);
    await page.close(); // the next check opens the same address in a tab of its own
  });

  await check("the same site's sign-up again reuses the saved password; its sign-in fills it", async () => {
    let page = await fill("workday-create-account.html");
    assert.equal(await page.$eval("#wd-pw", (el) => el.value), STRONG);
    assert.equal(siteAccounts.size, 1, "never a second account for one site");
    page = await fill("workday-sign-in.html");
    assert.equal(await page.$eval("#si-email", (el) => el.value), "sam@example.com");
    assert.equal(await page.$eval("#si-pw", (el) => el.value), STRONG);
  });

  await check("icims register: email twice and a password cut to the box's 16 characters", async () => {
    siteAccounts.clear();
    const page = await fill("icims-register.html");
    assert.equal(await page.$eval("#rf-email2", (el) => el.value), "sam@example.com");
    assert.equal(await page.$eval("#rf-pw", (el) => el.value), STRONG.slice(0, 16));
    assert.equal(await page.$eval("#rf-first", (el) => el.value), "Sam", "the rest of the form is still filled");
    assert.equal(JSON.parse(seen.filter((x) => x.url === "/site-accounts/for-page").at(-1).body).max_length, 16);
  });

  await check("a page can't ask the service worker for another site's password", async () => {
    const err = await worker.evaluate(async () => {
      try {
        await self.handle({ type: "siteAccountsForSignIn", url: "https://acme.wd5.myworkdayjobs.com/" }, { id: chrome.runtime.id, url: "http://evil.example/", tab: { id: 1 } });
        return "answered";
      } catch (e) {
        return e.message;
      }
    });
    assert.match(err, /https pages only/);
    const ignored = await worker.evaluate(() => self.handle({ type: "siteAccountsForSignIn", url: "https://acme.wd5.myworkdayjobs.com/" }, { id: chrome.runtime.id, url: "http://127.0.0.1:1/other", tab: { id: 1 } }));
    assert.equal(JSON.parse(seen.at(-1).body).url, "http://127.0.0.1:1/other", "the message's own url is ignored");
    assert.equal(Array.isArray(ignored), true);
  });

  await check("Fill drafts the empty written question by itself, unless the setting is off", async () => {
    const off = await fill("submit-answers.html?off");
    await off.waitForTimeout(1000);
    assert.equal(await off.inputValue("#why"), "");
    await off.close();
    await worker.evaluate(() => chrome.storage.local.set({ answerOnFill: true }));
    try {
      const page = await fill("submit-answers.html?auto");
      await until(async () => (await page.inputValue("#why")) === "At Acme I built a billing service in Python.", "the drafted answer");
      await page.close();
    } finally {
      await worker.evaluate(() => chrome.storage.local.set({ answerOnFill: false }));
    }
  });

  await check("drafts go to the configured API with the token", async () => {
    const draft = await worker.evaluate(() => self.handle({ type: "draft", question: "Why us?", pageText: "Initech", maxWords: 100 }, { id: chrome.runtime.id, url: chrome.runtime.getURL("") }));
    assert.equal(draft.answer, "At Acme I built a billing service in Python.");
    assert.equal(seen.some((x) => x.url === "/jobs/added-by-link" && !JSON.parse(x.body).started), false, "the panel no longer adds jobs by link");
  });

  // Auto-track: the test presses Submit as the applicant would (on a local
  // fixture); the extension only watches.
  const appliedCalls = () => seen.filter((s) => s.url.endsWith("/applied") && s.method === "POST");
  const trackedLinks = () => seen.filter((s) => s.url === "/jobs/added-by-link").map((s) => JSON.parse(s.body)).filter((b) => !b.started);
  const startedLinks = () => seen.filter((s) => s.url === "/jobs/added-by-link").map((s) => JSON.parse(s.body)).filter((b) => b.started);
  const sentCalls = () => seen.filter((s) => s.method === "PUT" && s.url.endsWith("/sent"));

  await check("auto-track: a thank-you in the same page tracks the job as Applied once", async () => {
    const before = appliedCalls().length;
    const page = await fill("submit-in-page.html");
    await page.click("button[type=submit]");
    await page.waitForSelector("text=Thank you for applying");
    for (let i = 0; i < 40 && appliedCalls().length === before; i++) await page.waitForTimeout(250);
    assert.equal(appliedCalls().length, before + 1);
    const last = trackedLinks().at(-1);
    assert.deepEqual(last, { url: `http://127.0.0.1:${PAGE_PORT}/submit-in-page.html`, company: last.company, title: "Backend Intern", track_only: true });
    await page.waitForTimeout(1500);
    assert.equal(appliedCalls().length, before + 1, "tracked once");
    await page.close();
  });

  await check("started: a fill on a form puts the job In Progress once; a refill adds no second", async () => {
    const link = `http://127.0.0.1:${PAGE_PORT}/submit-answers.html?started`;
    const before = startedLinks().length;
    const page = await fill("submit-answers.html?started");
    for (let i = 0; i < 40 && startedLinks().length === before; i++) await page.waitForTimeout(250);
    assert.equal(startedLinks().length, before + 1);
    assert.deepEqual(startedLinks().at(-1), { url: link, company: startedLinks().at(-1).company, title: "Platform Intern", track_only: true, started: true });
    const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0].id, link);
    await worker.evaluate((id) => self.inject(id), tabId);
    await page.waitForTimeout(1500);
    assert.equal(startedLinks().length, before + 1, "reported once");
    await page.close();
  });

  await check("answers: leaving without submitting sends no final answers; the job stays In Progress", async () => {
    const finalCalls = () => sentCalls().filter((s) => JSON.parse(s.body).draft !== true);
    const before = finalCalls().length;
    const applied = appliedCalls().length;
    const page = await fill("submit-answers.html?leave");
    await page.fill("#first_name", "Samuel");
    await page.fill("#why", "I wrote this myself.");
    await page.close();
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal(finalCalls().length, before);
    assert.equal(appliedCalls().length, applied);
    assert.equal(startedLinks().some((b) => b.url.endsWith("?leave")), true);
  });

  await check("answers: the applicant's own press, then the site's confirmation, saves the final answers and not the sensitive ones", async () => {
    const before = sentCalls().length;
    const applied = appliedCalls().length;
    const page = await fill("submit-answers.html?answers");
    await page.fill("#first_name", "Samuel");
    await page.fill("#why", "I wrote this myself.");
    await page.fill("#dob", "01/02/2000");
    await page.fill("#gender", "Female");
    await page.fill("#sig", "Sam Seeker");
    await page.click("button[type=submit]");
    await page.waitForSelector("text=Thank you for applying");
    for (let i = 0; i < 40 && sentCalls().length === before; i++) await page.waitForTimeout(250);
    assert.equal(sentCalls().length, before + 1);
    const order = seen.map((s) => (s.method === "PUT" && s.url.endsWith("/sent") ? "sent" : s.url.endsWith("/applied") ? "applied" : ""));
    assert.ok(order.lastIndexOf("sent") > order.lastIndexOf("applied"), "answers go after the job is applied");
    assert.equal(appliedCalls().length, applied + 1);
    const { answers } = JSON.parse(sentCalls().at(-1).body);
    const byQuestion = Object.fromEntries(answers.map((a) => [a.question, a]));
    assert.equal(byQuestion["First name"].answer, "Samuel", "the applicant's edit, not the fill");
    assert.equal(byQuestion["Why do you want this job?"].answer, "I wrote this myself.");
    assert.equal(byQuestion["Why do you want this job?"].ai, false);
    const sentText = sentCalls().at(-1).body;
    for (const secret of ["01/02/2000", "Female", "csrf-secret", "Sam Seeker", "Date of birth", "Gender"]) assert.equal(sentText.includes(secret), false, secret);
    await page.waitForTimeout(1000);
    assert.equal(sentCalls().length, before + 1, "sent once");
    await page.close();
  });

  const draftCalls = () => sentCalls().filter((s) => JSON.parse(s.body).draft === true);
  const typeInto = async (page, sel, text) => {
    await page.click(sel);
    await page.keyboard.type(text);
  };

  await check("draft: typing is saved as a draft without the sensitive fields; reopening and Fill puts the text back; a submit sends the final and no draft after it", async () => {
    const before = draftCalls().length;
    const page = await fill("submit-answers.html?draft");
    await typeInto(page, "#why", "My draft essay.");
    await typeInto(page, "#dob", "01/02/2000");
    await typeInto(page, "#gender", "Female");
    await typeInto(page, "#sig", "Sam Seeker");
    for (let i = 0; i < 40 && !draftCalls().slice(before).some((s) => s.body.includes("My draft essay.")); i++) await page.waitForTimeout(250);
    const saved = draftCalls().at(-1);
    assert.ok(saved.body.includes("My draft essay."), "saved a few seconds after typing");
    for (const secret of ["01/02/2000", "Female", "csrf-secret", "Sam Seeker", "Date of birth"]) assert.equal(saved.body.includes(secret), false, secret);
    await page.close();
    const count = draftCalls().length;
    const again = await fill("submit-answers.html?draft");
    for (let i = 0; i < 40 && (await again.inputValue("#why")) === ""; i++) await again.waitForTimeout(250);
    assert.equal(await again.inputValue("#why"), "My draft essay.", "the saved text is back");
    assert.equal(await again.inputValue("#dob"), "", "a sensitive box is never restored");
    await again.waitForTimeout(4500);
    assert.equal(draftCalls().length, count, "the restored form changes nothing, so nothing is sent");
    await typeInto(again, "#nick", "Sammy");
    await again.click("button[type=submit]");
    await again.waitForSelector("text=Thank you for applying");
    const finals = () => sentCalls().filter((s) => JSON.parse(s.body).draft !== true);
    const finalsBefore = finals().length;
    for (let i = 0; i < 40 && finals().length === finalsBefore; i++) await again.waitForTimeout(250);
    const final = JSON.parse(finals().at(-1).body);
    assert.ok(final.answers.some((a) => a.question === "Why do you want this job?" && a.answer === "My draft essay."));
    assert.ok(final.answers.some((a) => a.question === "Preferred name" && a.answer === "Sammy"));
    assert.equal("draft" in final, false);
    const drafts = draftCalls().length;
    await again.waitForTimeout(4500);
    assert.equal(draftCalls().length, drafts, "no draft follows the final");
    await again.close();
  });

  await check("files: the final send names the resume HireLoop attached, and none once the applicant replaced it", async () => {
    const finals = () => sentCalls().filter((s) => JSON.parse(s.body).draft !== true);
    const resumeId = sampleData().resume.id;
    let before = finals().length;
    const page = await fill("submit-answers.html?file-kept");
    await page.click("button[type=submit]");
    await page.waitForSelector("text=Thank you for applying");
    for (let i = 0; i < 40 && finals().length === before; i++) await page.waitForTimeout(250);
    assert.deepEqual(JSON.parse(finals().at(-1).body).resume, { kind: "uploaded", id: resumeId });
    await page.close();
    before = finals().length;
    const own = await fill("submit-answers.html?file-own");
    await own.setInputFiles("#resume", { name: "Mine.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4\n%%EOF\n") });
    await own.click("button[type=submit]");
    await own.waitForSelector("text=Thank you for applying");
    for (let i = 0; i < 40 && finals().length === before; i++) await own.waitForTimeout(250);
    const sent = JSON.parse(finals().at(-1).body);
    assert.equal("resume" in sent, false);
    assert.ok(sent.answers.some((a) => a.question === "Resume" && a.answer === "Mine.pdf"), "their own file's name is kept as an answer");
    await own.close();
  });

  await check("auto-track: a submit that loads a confirmation page tracks the form's job", async () => {
    const before = appliedCalls().length;
    const page = await fill("submit-full-page.html");
    await page.click("button[type=submit]");
    await page.waitForURL(/submit-done\.html/);
    for (let i = 0; i < 40 && appliedCalls().length === before; i++) await page.waitForTimeout(250);
    assert.equal(appliedCalls().length, before + 1);
    assert.equal(trackedLinks().at(-1).url, `http://127.0.0.1:${PAGE_PORT}/submit-full-page.html`);
    assert.equal(trackedLinks().at(-1).title, "Data Intern");
    await page.close();
  });

  await check("Chrome opens a native side panel that can fill and review an active tab", async () => {
    // Playwright cannot press the browser toolbar. Open the same native
    // surface with a user gesture in the extension, then drive that view.
    await popup.evaluate(() => {
      document.querySelector("h1").onclick = async () => {
        const win = await chrome.windows.getCurrent();
        await chrome.sidePanel.open({ windowId: win.id });
      };
    });
    await popup.click("h1");
    await popup.waitForFunction(() => chrome.extension.getViews().some((w) =>
      w !== window && w.document.querySelector("#ready:not([hidden])")), null, { timeout: 8000 });
    assert.equal((await worker.evaluate(() => chrome.runtime.getContexts({ contextTypes: ["SIDE_PANEL"] }))).length, 1);
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${PAGE_PORT}/greenhouse-like.html?native`);
    await page.bringToFront();
    await popup.evaluate(() => chrome.extension.getViews().find((w) => w !== window).document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot.querySelector(".act button.primary").click());
    await popup.waitForFunction(() => chrome.extension.getViews().some((w) =>
      w !== window && w.document.querySelector(".review:not([hidden]) #jfh-panel-host")?.shadowRoot.querySelector("button.chip.ask")),
      null, { timeout: 10000 });
    assert.equal(await page.inputValue("#first_name"), "Sam");
    assert.equal(await page.locator("#jfh-panel-host").count(), 0);
    await page.close();
    await popup.bringToFront();
  });

  await check("set to open on top of the page: icon, fold, reload, fill and back to the side panel", async () => {
    const url = `http://127.0.0.1:${PAGE_PORT}/greenhouse-like.html?onpage`;
    const page = await context.newPage();
    await page.setViewportSize({ width: 1200, height: 800 });
    await page.goto(url);
    await popup.bringToFront();
    if ((await popup.textContent("#settings")).trim() === "Settings") await popup.click("#settings");
    await popup.check("#place-page");
    const sidePanels = () => worker.evaluate(async () => (await chrome.runtime.getContexts({ contextTypes: ["SIDE_PANEL"] })).length);
    await until(async () => (await sidePanels()) === 0, "Chrome's side panel to close");
    await page.bringToFront();

    const cdp = await context.browser().newBrowserCDPSession();
    const toolbar = async () => {
      const { targetInfos } = await cdp.send("Target.getTargets", { filter: [{ type: "tab" }] });
      await cdp.send("Extensions.triggerAction", { id: extensionId, targetId: targetInfos.find((t) => t.url === page.url()).targetId });
    };
    const panel = () => page.frames().find((f) => f.url().endsWith("/src/popup/popup.html"));
    const size = async () => (panel() ? panel().evaluate(() => [innerWidth, innerHeight]) : [0, 0]);
    const shown = () => page.evaluate(() => document.elementFromPoint(900, 700)?.id === "jfh-page-panel-host");
    // The folded icon sits 22 px in from the page's right edge. Measured, not
    // fixed at the window's 1200 px, so a page with a classic scrollbar (CI
    // runners differ) still gets the click on the icon.
    const pressIcon = async () => page.mouse.click((await page.evaluate(() => document.documentElement.clientWidth)) - 22, 110);

    await page.goto("chrome://version/");
    const opened = context.waitForEvent("page");
    await toolbar();
    const own = await opened;
    // A slow CI runner can take more than 5 s to start the extension's own tab.
    await own.waitForSelector("#ready:not([hidden])", { timeout: 15000 });
    await own.close();
    await page.goto(url);
    await page.bringToFront();

    await toolbar();
    await until(shown, "the panel on the page");
    // The host can be on the page a moment before its frame is attached and
    // laid out (size() is [0, 0] until then), so wait for the size itself.
    await until(async () => (await size()).join("x") === "380x800", "the panel to cover the right edge, top to bottom");
    assert.deepEqual(await size(), [380, 800], "it covers the right edge, top to bottom");
    assert.equal(await sidePanels(), 0);
    await panel().waitForSelector("#ready:not([hidden])");
    assert.equal(await panel().isVisible("#home"), false, "it opens on the review, not Settings");

    const mainButton = () => panel().evaluate(() => document.querySelector(".review:not([hidden]) #jfh-panel-host")?.shadowRoot.querySelector(".act button.primary")?.textContent);
    await until(async () => (await mainButton()) === "Fill", "the Fill button");
    await panel().evaluate(() => document.querySelector(".review:not([hidden]) #jfh-panel-host").shadowRoot.querySelector(".act button.primary").click());
    await until(async () => (await mainButton()) === "Fill again", "the fill");
    assert.equal(await page.inputValue("#first_name"), "Sam");
    assert.equal(await panel().locator(".review[data-tab]").count(), 1, "the panel itself is never read as a form");
    await page.screenshot({ path: path.join(work, "on-page-open.png") });

    await panel().click("#fold");
    await until(async () => !(await shown()), "the panel to fold");
    await page.screenshot({ path: path.join(work, "on-page-folded.png") });
    await pressIcon();
    await until(shown, "the icon to open the panel");
    // Read until it shows: the frame redraws the review a moment after the host is back.
    await until(async () => (await mainButton()) === "Fill again", "folding to keep the review");

    await page.reload();
    await until(shown, "the panel after a reload");
    await toolbar();
    await until(async () => !(await shown()), "the toolbar icon to fold it");

    await pressIcon();
    await until(shown, "the panel again");
    await until(async () => Boolean(panel()), "the panel's frame");
    await panel().waitForSelector("#settings:not([hidden])");
    await panel().click("#settings");
    await page.screenshot({ path: path.join(work, "on-page-settings.png") });
    for (const email of ["other@example.com", "sam@example.com"]) {
      await worker.evaluate((email) => chrome.storage.local.set({ email }), email);
      await until(async () => (await panel().textContent("#who")) === email, "the panel to follow a sign-in made in another tab");
    }
    await panel().click("#place-side");
    await until(async () => !panel() && (await sidePanels()) === 1, "Chrome's side panel to come back");
    await page.close();
    await popup.bringToFront();
  });

  await check("the API saw only the extension's own calls, all authenticated after sign-in", async () => {
    const paths = new Set(seen.map((s) => s.url.split("?")[0].replace(/[0-9a-f-]{36}/g, ":id")));
    assert.deepEqual([...paths].sort(), [
      "/applicants/:id/answer-bank", "/applicants/:id/applications/:id/sent", "/applicants/:id/gmail/notify", "/autofill/ai", "/autofill/ats-score", "/autofill/claude/token", "/autofill/config", "/autofill/cover-letter", "/autofill/draft", "/autofill/me", "/autofill/resumes",
      "/autofill/resumes/built/:id/file", "/autofill/resumes/uploaded/:id/file",
      "/autofill/session", "/jobs/:id/applied", "/jobs/added-by-link", "/site-accounts/for-page", "/site-accounts/sign-in",
    ]);
    for (const s of seen.filter((x) => !x.url.startsWith("/autofill/session") && x.url !== "/autofill/config")) {
      assert.equal(s.auth, "Bearer access-1", s.url);
    }
  });

  await check("sign out clears the tokens", async () => {
    await popup.bringToFront();
    await popup.reload();
    await popup.waitForSelector("#ready:not([hidden])");
    if ((await popup.textContent("#settings")).trim() === "Settings") await popup.click("#settings");
    await popup.click("#sign-out");
    await popup.waitForSelector("#sign-in:not([hidden])");
    const stored = await worker.evaluate(() => chrome.storage.local.get(null));
    assert.equal(stored.refreshToken, undefined);
    assert.equal(await worker.evaluate(() => readSecret("refreshToken")), undefined);
    const logout = seen.find((s) => s.url === "/autofill/session/logout");
    assert.ok(logout, "the server is told, so the refresh token is spent");
    assert.equal(logout.auth, "Bearer access-1");
  });
} finally {
  await context.close();
  api.close();
  pages.close();
}

console.log(failures ? `# ${failures} failed` : "# all passed");
process.exit(failures ? 1 : 0);
