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
import { chromium } from "playwright-core";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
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
const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const seen = [];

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
    if (req.url === "/autofill/me") return json(res, 200, data);
    if (req.url === `/applicants/${data.applicant_id}/resumes/${data.resume.id}/bytes`) {
      res.writeHead(200, { "Content-Type": "application/pdf" });
      return res.end(PDF);
    }
    if (req.url === "/autofill/draft") return json(res, 200, { answer: "At Acme I built a billing service in Python.", missing: [], placeholders: [], uses_left: 9 });
    if (req.url === "/jobs/added-by-link") return json(res, 200, { job_id: "00000000-0000-4000-8000-0000000000bb", stage: "saved" });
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
const work = fs.mkdtempSync(path.join(os.tmpdir(), "jfh-e2e-"));
const copy = path.join(work, "extension");
fs.cpSync(extensionDir, copy, { recursive: true, filter: (src) => !src.includes(`${path.sep}node_modules`) && !src.includes(`${path.sep}test`) });
const manifest = JSON.parse(fs.readFileSync(path.join(copy, "manifest.json"), "utf8"));
manifest.host_permissions = ["http://localhost/*", "http://127.0.0.1/*"];
fs.writeFileSync(path.join(copy, "manifest.json"), JSON.stringify(manifest, null, 2));

const context = await chromium.launchPersistentContext(path.join(work, "profile"), {
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: [`--disable-extensions-except=${copy}`, `--load-extension=${copy}`, "--no-sandbox"],
});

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
  let [worker] = context.serviceWorkers();
  if (!worker) worker = await context.waitForEvent("serviceworker", { timeout: 15000 });
  const extensionId = new URL(worker.url()).host;
  console.log(`# extension ${extensionId} loaded`);

  const popup = await context.newPage();
  popup.on("console", (m) => console.log(`# popup console: ${m.text()}`));
  popup.on("pageerror", (e) => console.log(`# popup error: ${e.message}`));
  await popup.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
  await popup.waitForTimeout(1500);
  console.log("# popup:", await popup.evaluate(() => ["connect", "sign-in", "ready"].map((id) => id + "=" + !document.getElementById(id).hidden).join(" ") + " msg=" + document.getElementById("message").textContent));

  await check("popup connects to the API address", async () => {
    await popup.waitForSelector("#connect:not([hidden])", { timeout: 10000 });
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

  async function fill(fixture) {
    const page = await context.newPage();
    await page.goto(`http://127.0.0.1:${PAGE_PORT}/${fixture}`);
    const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0].id, page.url());
    await worker.evaluate((id) => self.inject(id), tabId);
    await page.waitForSelector("#jfh-panel-host", { state: "attached", timeout: 15000 });
    await page.waitForTimeout(300);
    return page;
  }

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
    assert.equal(await page.$eval("#consent", (el) => el.checked), false);
    const file = await page.$eval("#resume", (el) => el.files.length ? { name: el.files[0].name, size: el.files[0].size, type: el.files[0].type } : null);
    assert.deepEqual(file, { name: "Sam_Seeker_Resume.pdf", size: PDF.length, type: "application/pdf" });
    assert.equal(await page.$eval("#first_name", (el) => el.getAttribute("data-jfh")), "filled");
    await page.waitForTimeout(300);
    assert.equal(submitted, false);
    await page.screenshot({ path: path.join(work, "greenhouse-like.png"), fullPage: false });
    console.log(`# screenshot: ${path.join(work, "greenhouse-like.png")}`);
  });

  await check("workday-like step: listbox picked, next step left to the applicant", async () => {
    const page = await fill("workday-like.html");
    assert.equal(await page.$eval("#input-1", (el) => el.value), "Sam");
    assert.equal(await page.$eval("#state-btn", (el) => el.textContent), "New York");
    assert.equal(await page.$eval("[data-automation-id=file-upload-input-ref]", (el) => el.files.length), 1);
  });

  await check("smartrecruiters-like page: shadow-root fields filled", async () => {
    const page = await fill("smartrecruiters-like.html");
    const value = (f) => page.$eval(`[data-field=${f}]`, (el) => el.shadowRoot.querySelector("input").value);
    assert.equal(await value("first-name"), "Sam");
    assert.equal(await value("confirm-email"), "sam@example.com");
  });

  await check("drafts and tracking go to the configured API with the token", async () => {
    const draft = await worker.evaluate(() => self.handle({ type: "draft", question: "Why us?", pageText: "Initech", maxWords: 100 }, { id: chrome.runtime.id, url: chrome.runtime.getURL("") }));
    assert.equal(draft.answer, "At Acme I built a billing service in Python.");
    const tracked = await worker.evaluate(() => self.handle({ type: "track", url: "https://boards.greenhouse.io/initech/jobs/1", company: "Initech", title: "Backend Intern" }, { id: chrome.runtime.id, url: chrome.runtime.getURL("") }));
    assert.equal(tracked.stage, "saved");
    const call = seen.find((s) => s.url === "/jobs/added-by-link");
    assert.equal(call.auth, "Bearer access-1");
    assert.equal(JSON.parse(call.body).track_only, true);
  });

  await check("the API saw only the extension's own calls, all authenticated after sign-in", async () => {
    const paths = new Set(seen.map((s) => s.url.replace(/[0-9a-f-]{36}/g, ":id")));
    assert.deepEqual([...paths].sort(), [
      "/applicants/:id/resumes/:id/bytes", "/autofill/config", "/autofill/draft", "/autofill/me",
      "/autofill/session", "/jobs/added-by-link",
    ]);
    for (const s of seen.filter((x) => !x.url.startsWith("/autofill/session") && x.url !== "/autofill/config")) {
      assert.equal(s.auth, "Bearer access-1", s.url);
    }
  });

  await check("sign out clears the tokens", async () => {
    await popup.reload();
    await popup.waitForSelector("#ready:not([hidden])");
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
