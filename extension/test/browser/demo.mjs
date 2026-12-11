// A recorded walk through HireLoop for people who want to see it work: a
// video and screenshots of sign-up, resume upload, the experience bank, the
// resume builder, the Jobs page and ATS score, cover letters, AI Models,
// the Password Manager, then the extension filling a mock Greenhouse form
// and a mock Workday sign-up, stopping before Submit and Create Account.
// It is a demo, not a test: it asserts only what it must to move on.
//
//   docker compose -f selfhost/docker-compose.yml up -d --wait
//   CHROME_PATH=/path/to/chromium node test/browser/demo.mjs [out-dir]
//
// Settings (environment): HIRELOOP_API, HIRELOOP_WEB, HIRELOOP_MAILPIT,
// HIRELOOP_SUPABASE, HIRELOOP_ENV (selfhost/.env, for the anon key).
// Output: <out-dir>/hireloop-demo.webm and <out-dir>/NN-name.png
// (default out-dir: ./demo-out). The demo account is made fresh each run
// and kept, so you can sign in as it afterwards.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright-core";
import { servePages, testCopy } from "./harness.mjs";
import { Api, ANSWERS } from "./stack.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../..");
const API = process.env.HIRELOOP_API || "http://localhost:8000";
const WEB = process.env.HIRELOOP_WEB || "http://localhost:3000";
const MAILPIT = process.env.HIRELOOP_MAILPIT || "http://localhost:8025";
const SUPABASE = process.env.HIRELOOP_SUPABASE || "http://localhost:54321";
const ENV_FILE = process.env.HIRELOOP_ENV || path.join(repo, "selfhost/.env");
const OUT = path.resolve(process.argv[2] || "demo-out");
const RESUME = path.join(repo, "backend/data/reading_set_personas/08_new_grad.pdf");
const PAGE_PORT = 18920;
const PAGES = `http://127.0.0.1:${PAGE_PORT}`;
const SIZE = { width: 1440, height: 900 };

const USER = {
  first: "Daniel",
  last: "Okafor",
  email: `daniel.okafor.${Date.now().toString(36)}@example.com`,
  password: "Demo-password-2027",
};

fs.mkdirSync(OUT, { recursive: true });
const anon = /^ANON_KEY=(.*)$/m.exec(fs.readFileSync(ENV_FILE, "utf8"))?.[1]?.trim();
if (!anon) throw new Error(`no ANON_KEY in ${ENV_FILE}`);

const pages = await servePages({ port: PAGE_PORT });
const { work, copy } = testCopy(["http://localhost/*", "http://127.0.0.1/*"]);
const context = await chromium.launchPersistentContext(path.join(work, "profile"), {
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  viewport: SIZE,
  recordVideo: { dir: path.join(work, "video"), size: SIZE },
  args: [`--disable-extensions-except=${copy}`, `--load-extension=${copy}`, "--no-sandbox", "--no-proxy-server"],
});
let [worker] = context.serviceWorkers();
if (!worker) worker = await context.waitForEvent("serviceworker", { timeout: 15000 });
const extensionId = new URL(worker.url()).host;

// One tab carries the whole video; Playwright records each page on its own,
// so the demo moves this tab rather than opening others.
const page = context.pages()[0] || (await context.newPage());
page.setDefaultTimeout(30000);

let shot = 0;
async function snap(name) {
  const file = path.join(OUT, `${String(++shot).padStart(2, "0")}-${name}.png`);
  await page.screenshot({ path: file });
  console.log(`# ${path.basename(file)}`);
}

/** A caption bar on the page for `hold` ms, so the video explains itself. */
async function caption(text, hold = 1800) {
  await page.evaluate((t) => {
    let bar = document.getElementById("hl-demo-caption");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "hl-demo-caption";
      bar.style.cssText = "position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:2147483647;" +
        "max-width:80%;padding:12px 20px;border-radius:12px;background:rgba(24,16,48,.88);color:#fff;" +
        "font:500 18px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);pointer-events:none;text-align:center";
      document.documentElement.appendChild(bar);
    }
    bar.textContent = t;
  }, text).catch(() => {});
  await page.waitForTimeout(hold);
  await page.evaluate(() => document.getElementById("hl-demo-caption")?.remove()).catch(() => {});
}

async function go(url, { settle = 1500 } = {}) {
  await page.goto(/^[a-z-]+:/.test(url) ? url : WEB + url);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(settle);
}

async function type(selector, text) {
  await page.click(selector);
  await page.type(selector, text, { delay: 25 });
}

const steps = [];
async function step(name, fn) {
  try {
    await fn();
    steps.push(`ok - ${name}`);
    console.log(`ok - ${name}`);
  } catch (err) {
    steps.push(`not ok - ${name}: ${String(err.message || err).split("\n")[0]}`);
    console.log(`not ok - ${name}\n  ${String(err.stack || err).split("\n").slice(0, 6).join("\n  ")}`);
    await page.screenshot({ path: path.join(OUT, `error-${name.replace(/\W+/g, "-")}.png`) }).catch(() => {});
  }
}

// A local model on a CPU takes minutes. `slow` marks that stretch of the
// video so the MP4 plays it fast (see the end), with a caption saying so.
const started = Date.now();
const fastSegments = [];
async function slow(what, fn) {
  await page.evaluate((t) => {
    const bar = document.createElement("div");
    bar.id = "hl-demo-wait";
    bar.style.cssText = "position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:2147483647;" +
      "padding:10px 18px;border-radius:12px;background:rgba(109,63,216,.92);color:#fff;font:500 16px/1.4 system-ui,sans-serif;pointer-events:none";
    bar.textContent = `${t} on this computer's CPU (sped up in the video)`;
    document.documentElement.appendChild(bar);
  }, what).catch(() => {});
  const from = Date.now() - started;
  try {
    return await fn();
  } finally {
    const to = Date.now() - started;
    if (to - from > 4000) fastSegments.push([from + 1500, to - 500]);
    console.log(`  ${what}: ${Math.round((to - from) / 1000)} s`);
    await page.evaluate(() => document.getElementById("hl-demo-wait")?.remove()).catch(() => {});
  }
}

// ---------- 1. Sign up, confirm, sign in ----------
await step("sign up", async () => {
  await go("/signup");
  await caption("HireLoop runs on your own computer. Start by making an account.");
  await type("#first-name", USER.first);
  await type("#last-name", USER.last);
  await type("#email", USER.email);
  await type("#password", USER.password);
  await snap("sign-up");
  await page.click("button:has-text('Create Account')");
  await page.waitForTimeout(2500);
  await caption("The confirmation email goes to Mailpit, the stack's own mail catcher. Nothing leaves your machine.");
  await snap("check-email");
});

await step("confirm email", async () => {
  let msg;
  for (let i = 0; i < 20 && !msg; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${USER.email}`)}`).then((r) => r.json());
    msg = res.messages && res.messages[0];
    if (!msg) await new Promise((r) => setTimeout(r, 500));
  }
  if (!msg) throw new Error("no confirmation email in Mailpit");
  await go(`${MAILPIT}/view/${msg.ID}`, { settle: 1200 });
  await caption("Mailpit shows the confirmation email.");
  await snap("mailpit-confirm");
  const full = await fetch(`${MAILPIT}/api/v1/message/${msg.ID}`).then((r) => r.json());
  const m = /token_hash=([\w-]+)&(?:amp;)?type=(\w+)/.exec(full.HTML + full.Text);
  const res = await fetch(`${SUPABASE}/auth/v1/verify`, {
    method: "POST",
    headers: { apikey: anon, "Content-Type": "application/json" },
    body: JSON.stringify({ type: m[2], token_hash: m[1] }),
  });
  if (!res.ok) throw new Error(`verify ${res.status}`);
});

await step("sign in", async () => {
  await go("/login");
  await caption("Sign in with the new account.", 800);
  await type("#email", USER.email);
  await type("#password", USER.password);
  await page.click("button[type=submit]:has-text('Sign In')");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  await page.waitForTimeout(2000);
  await caption("Signed in.");
  await snap("after-sign-in");
});

// ---------- 2. Onboarding: what job, then the resume ----------
/** Clicks the first enabled button whose text is one of `names`. */
async function press(...names) {
  for (const n of names) {
    const b = page.locator(`button:has-text("${n}"):enabled`).first();
    if (await b.count()) {
      await b.click();
      return n;
    }
  }
  throw new Error(`none of ${names.join(", ")} on ${page.url()}`);
}

await step("onboarding: job preferences", async () => {
  await page.waitForURL(/onboarding/, { timeout: 15000 });
  await caption("A short setup asks what job you want.", 1200);
  await press("Search All Roles");
  await page.waitForTimeout(600);
  await page.type("input[placeholder='Search or type a role']", "Software Engineer", { delay: 30 });
  await page.waitForTimeout(800);
  await page.locator("text=Software Engineer").last().click();
  await press("Done");
  await page.waitForTimeout(600);
  await snap("onboarding-role");
  await press("Continue");
  const picks = { "job-type": "Full-Time", level: "New Grad", where: "Hybrid", location: "Not Sure Yet", pay: "$100k+ a year" };
  for (let i = 0; i < 6 && !/step=resume/.test(page.url()); i++) {
    await page.waitForTimeout(900);
    const step = new URL(page.url()).searchParams.get("step");
    await press(picks[step] || "Not Sure Yet");
    await page.waitForTimeout(500);
    if (!/step=resume/.test(page.url()) && new URL(page.url()).searchParams.get("step") === step) await press("Continue");
  }
});

await step("onboarding: upload and read the resume", async () => {
  await page.waitForTimeout(800);
  await press("Yes, I have one");
  await press("Continue");
  await page.waitForTimeout(1000);
  await caption("Upload a resume. HireLoop reads it on your own server.", 1200);
  await page.setInputFiles("input[type=file]", RESUME);
  await page.waitForTimeout(1200);
  await press("Read Resume");
  await slow("The resume reader works", () => page.waitForSelector("h1:has-text('Check what HireLoop found')", { timeout: 300000 }));
  await caption("It found the school, jobs, projects and skills. You can fix anything before saving.", 2500);
  await snap("resume-read");
  await page.mouse.move(400, 500);
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, 450);
    await page.waitForTimeout(700);
  }
  await snap("resume-read-more");
  await press("Save Resume");
  await page.waitForTimeout(2000);
});

await step("onboarding: the rest", async () => {
  const picks = { authorization: "Yes", sponsorship: "No" };
  for (let i = 0; i < 10 && /onboarding/.test(page.url()); i++) {
    const step = new URL(page.url()).searchParams.get("step");
    console.log(`  onboarding step ${step}`);
    if (step === "contact" && i < 9) await snap("onboarding-contact");
    if (picks[step]) await press(picks[step]);
    await page.waitForTimeout(500);
    const before = page.url();
    await press("Continue", "Find Jobs", "Skip", "Not Sure Yet", "Decide Later", "Maybe Later");
    await page.waitForTimeout(1500);
    if (page.url() === before) await page.waitForTimeout(1500);
  }
  await page.waitForTimeout(1500);
  await caption("Setup done. HireLoop opens the Jobs page.");
});

// The extension and the API use the same account. Application answers
// (work authorization, EEO, start date) save through the API here; the web
// app's Application Info page edits the same rows.
const api = new Api(API);
let applicantId;
await step("save application answers", async () => {
  await api.signIn(USER.email, USER.password);
  applicantId = (await api.call("/auth/me")).data.id;
  await api.call(`/applicants/${applicantId}/autofill-answers`, { method: "PATCH", body: { ...ANSWERS, gender: "male", hispanic_latino: "no", race: "black_african_american", pronouns: "he_him", languages: ["English"], address_line1: "14 Hillsborough St", postal_code: "27603" } });
});

// ---------- 3. The app ----------
await step("jobs page", async () => {
  await go("/jobs", { settle: 2500 });
  await caption("The Jobs page: postings HireLoop read from company job boards, scored against your resume.", 3000);
  await snap("jobs");
  await page.mouse.move(700, 500);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(1200);
});

await step("experience bank", async () => {
  await go("/experiences");
  await caption("Experiences: everything the resume reader found, in one bank every resume draws from.", 2800);
  await snap("experiences");
});

let posting;
await step("a posting and its ATS score", async () => {
  // A software posting with a description that asks for this resume's
  // languages, so the score and Tailor have something to work with.
  const list = [];
  for (const q of ["software engineer intern", "software engineer", "software"]) {
    const { data } = await api.call(`/jobs?q=${encodeURIComponent(q)}&limit=100`);
    list.push(...(Array.isArray(data) ? data : data.items || data.jobs || data.results || []));
  }
  let fallback;
  for (const j of list) {
    const full = (await api.call(`/jobs/${j.id}`)).data;
    const text = full.description || "";
    if (text.length < 800) continue;
    fallback ||= full;
    if (/\b(Java|Python)\b/.test(text) && /, (CA|NY|WA|TX|NC|MA|IL|CO|GA|VA)\b|United States|Remote/.test(full.location_label || full.location_raw || "")) {
      posting = full;
      break;
    }
  }
  posting ||= fallback;
  if (!posting) throw new Error("no software posting with a description yet");
  await go(`/jobs/${posting.id}`, { settle: 2500 });
  await caption(`A real posting: ${posting.title} at ${posting.company_name}.`, 2500);
  await snap("posting");
  await press("Check ATS Score");
  await page.waitForSelector("text=/Keyword Match/i", { timeout: 60000 });
  await page.waitForTimeout(1200);
  const card = page.locator("text=/Keyword Match/i").first();
  await card.scrollIntoViewIfNeeded();
  await page.mouse.wheel(0, -150);
  await caption("The ATS score: how a hiring system's resume screen reads this resume for this job. Rules only, on your own server.", 3500);
  await snap("ats-score");
});

await step("tailor the resume with the local model", async () => {
  await go(`/jobs/${posting.id}/tailor`, { settle: 2500 });
  await caption("Tailor My Resume, step 1: pick the resume to start from.", 2200);
  await press("Next");
  await caption("Step 2: the local model reads the posting's keywords. Add only the skills you have used.", 1500);
  await slow("The local model reads the posting", () => page.waitForSelector("text=/Keyword Match/", { timeout: 600000 }));
  await page.waitForTimeout(1000);
  await snap("tailor-keywords");
  await press("Tailor Resume");
  await page.waitForTimeout(2500);
  await snap("tailor-running");
  await slow("The local model rewrites the bullets", () =>
    page.waitForFunction(() => !/Tailoring /.test(document.body.innerText), null, { timeout: 900000 }));
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(5000);
  const changes = Number((/Suggestions\s*(\d+)/.exec(await page.innerText("body")) || [])[1] || 0);
  await caption(changes
    ? `The tailored resume. ${changes} suggested change${changes === 1 ? "" : "s"}, each shown next to the original: keep or undo each one.`
    : "The tailored resume. This run, the small local model kept every bullet as it was; you can still edit anything.", 4500);
  await snap("tailor-result");
  await page.mouse.move(1200, 500);
  for (let i = 0; i < 3; i++) {
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(800);
  }
  await snap("tailor-changes");
});

await step("resume builder", async () => {
  await go("/resumes", { settle: 2000 });
  await caption("Documents: uploaded and built resumes.", 1800);
  await snap("resumes");
  // Onboarding already built one from the bank: open it.
  await page.locator("text=(Copy)").first().click();
  await page.waitForURL(/\/resumes\/[0-9a-f-]{36}/, { timeout: 60000, waitUntil: "commit" });
  await page.waitForSelector("button:has-text('Download')", { timeout: 60000 });
  await page.waitForTimeout(6000);
  await caption("The resume builder: one-page PDF drawn from the bank, edited section by section.", 3000);
  await snap("resume-builder");
  await press("Download");
  await page.waitForTimeout(800);
  await caption("Download as PDF, Word or LaTeX.", 2000);
  await snap("resume-download");
  await page.keyboard.press("Escape");
});

await step("cover letter", async () => {
  await go(`/jobs/${posting.id}`, { settle: 2000 });
  await press("Write Cover Letter");
  await caption("Write Cover Letter: the local model drafts one from your experiences and this posting.", 1500);
  await slow("The local model writes the letter", () =>
    page.waitForSelector("text=/Your cover letter is ready|couldn't|Couldn't|failed/", { timeout: 900000 }));
  await page.waitForTimeout(1200);
  await snap("cover-letter-ready");
  await page.locator("button:has-text('View')").first().click();
  await page.waitForURL(/cover-letters/, { timeout: 30000, waitUntil: "commit" });
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(3000);
  await caption("The draft, saved in Documents > Cover Letters to edit. The extension attaches it to applications.", 4000);
  await snap("cover-letter");
});

await step("AI Models settings", async () => {
  await go("/settings/ai", { settle: 2500 });
  await caption("Settings > AI Models: a local model through Ollama, or your own Claude through HireLoop's MCP server.", 3500);
  await snap("ai-models");
  await page.mouse.move(800, 500);
  await page.mouse.wheel(0, 500);
  await page.waitForTimeout(1500);
  await snap("ai-models-more");
});

await step("application info", async () => {
  await go("/auto-apply/info", { settle: 2000 });
  await caption("Application Info: the answers forms ask for. The extension fills them from here.", 2800);
  await snap("application-info");
});

await step("password manager", async () => {
  await go("/auto-apply/info/passwords", { settle: 2000 });
  await caption("The Password Manager keeps job-site sign-ins, encrypted on your own server.", 2500);
  await press("Add Account");
  await page.waitForTimeout(600);
  await page.type("input[aria-label='Site address']", "initech.wd5.myworkdayjobs.com", { delay: 20 });
  await page.type("input[aria-label='Name (optional)']", "Initech", { delay: 20 });
  await page.type("input[aria-label='Email or user name']", USER.email, { delay: 10 });
  await caption("Leave the password blank and HireLoop makes a strong one.", 1800);
  await press("Save");
  await page.waitForTimeout(1500);
  const show = page.locator("button:has-text('Show')").first();
  if (await show.count()) await show.click();
  await page.waitForTimeout(800);
  await snap("password-manager");
});

// ---------- 4. The Chrome extension ----------
const popupUrl = `chrome-extension://${extensionId}/src/popup/popup.html`;
await step("extension: connect and sign in", async () => {
  await go(popupUrl, { settle: 800 });
  await caption("HireLoop's Chrome extension. It talks only to the server you give it.", 2200);
  await page.waitForSelector("#connect:not([hidden])", { timeout: 10000 });
  // The popup is 320px wide: shown at twice the size, so the video can read it.
  await page.addStyleTag({ content: "html{zoom:2} body{margin:24px auto!important}" });
  await page.fill("#api-url", "");
  await type("#api-url", API);
  await page.click("#connect-form button[type=submit]");
  await page.waitForSelector("#sign-in:not([hidden])", { timeout: 15000 });
  await type("#email", USER.email);
  await type("#password", USER.password);
  await page.click("#sign-in-form button[type=submit]");
  await page.waitForSelector("#ready:not([hidden])", { timeout: 15000 });
  await caption("Signed in. Fill this page (or Alt+Shift+F) fills the open application.", 2500);
  await snap("extension-popup");
});

/** The fixtures are bare HTML; a light style makes the video readable. Only
 *  the look changes: every field, name and script stays as the fixture has it. */
async function dress() {
  await page.addStyleTag({ content: `
    body{font:16px/1.5 system-ui,sans-serif;max-width:700px;margin:48px 0 0 140px;padding:0 24px;color:#1c1830}
    h1{font-size:28px;margin:0 0 4px} label{display:block;margin:14px 0 4px;font-weight:500}
    input:not([type=checkbox]):not([type=radio]),select,textarea{display:block;width:100%;box-sizing:border-box;padding:8px 10px;border:1px solid #c9c4d8;border-radius:8px;font:inherit}
    fieldset{border:1px solid #e3dfee;border-radius:12px;margin:20px 0;padding:8px 16px 16px}
    button,input[type=submit]{padding:10px 18px;border-radius:8px;border:0;background:#1c1830;color:#fff;font:inherit;margin-top:18px}
    .hl-mock{position:fixed;top:12px;left:12px;background:#fff4d6;border:1px solid #e8c766;border-radius:8px;padding:4px 10px;font-size:13px;z-index:10}` });
  await page.evaluate(() => {
    const tag = document.createElement("div");
    tag.className = "hl-mock";
    tag.textContent = "Mock page served on this computer, not a real job site";
    document.body.appendChild(tag);
  });
}

/** Presses Fill for the demo tab, as the shortcut does, and waits for the panel. */
async function fillPage() {
  const tab = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0].id, page.url());
  await worker.evaluate((id) => self.inject(id), tab);
  await page.waitForSelector("#jfh-panel-host", { state: "attached", timeout: 60000 });
  await page.waitForTimeout(1500);
}

await step("extension: fill a Greenhouse-style application", async () => {
  await go(`${PAGES}/greenhouse-like.html`, { settle: 800 });
  await dress();
  await caption("A mock Greenhouse-style application, served on this machine.", 2200);
  await snap("greenhouse-empty");
  await fillPage();
  await caption("Filled from HireLoop: name, contact, links, work authorization, EEO answers and the resume file.", 3500);
  await snap("greenhouse-filled");
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, 500);
    await page.waitForTimeout(900);
  }
  await caption("Questions it has no saved answer for are flagged for you, never made up.", 3000);
  await snap("greenhouse-filled-bottom");
  const submitted = await page.evaluate(() => window.__submitted || false);
  if (submitted || pages.posts.length) throw new Error("the form was submitted");
  await caption("It stops here. A person always presses Submit.", 3000);
  await snap("greenhouse-stops-before-submit");
});

await step("extension: Workday-style create account", async () => {
  await go(`${PAGES}/workday-create-account.html`, { settle: 800 });
  await dress();
  await caption("A mock Workday-style Create Account page.", 2000);
  await fillPage();
  await caption("Email filled, a strong password made and saved to the Password Manager. Terms and the CAPTCHA are left for you.", 4000);
  await snap("workday-create-account");
  if (pages.posts.length) throw new Error("the form was submitted");
  await caption("It never presses Create Account.", 2500);
});

await step("tracker", async () => {
  await go("/applications", { settle: 2000 });
  await caption("The Tracker keeps every application you save or send.", 2500);
  await snap("tracker");
});

if (process.env.DEMO_STOP === "1") {
  await context.close();
  pages.close();
  process.exit(0);
}

// ---------- done ----------
const video = page.video();
const recorded = video && (await video.path());
await context.close();
pages.close();
if (recorded) {
  const file = path.join(OUT, "hireloop-demo.webm");
  fs.copyFileSync(recorded, file);
  console.log(`# ${file}`);
  fs.writeFileSync(path.join(OUT, "fast-segments.json"), JSON.stringify(fastSegments));
  makeMp4(file, path.join(OUT, "hireloop-demo.mp4"), fastSegments);
}
console.log(`\n${steps.filter((l) => l.startsWith("ok")).length} of ${steps.length} steps ran`);
console.log(`# demo account: ${USER.email} / ${USER.password}`);
fs.rmSync(work, { recursive: true, force: true });
process.exit(steps.some((l) => l.startsWith("not ok")) ? 1 : 0);

/**
 * The web's MP4 (H.264) from the recording, with each slow stretch played
 * 12 times as fast, and a poster from the first seconds. Needs ffmpeg on
 * PATH; without it the WebM is the output.
 */
function makeMp4(webm, mp4, segments) {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
  } catch {
    console.log("# no ffmpeg: kept the WebM only");
    return;
  }
  const parts = [];
  let at = 0;
  for (const [from, to] of segments) {
    parts.push([at / 1000, from / 1000, 1]);
    parts.push([from / 1000, to / 1000, 12]);
    at = to;
  }
  parts.push([at / 1000, null, 1]);
  // One encode per part, then a lossless join: one filter graph over the
  // whole recording held every branch's frames and ran out of memory.
  const dir = fs.mkdtempSync(path.join(path.dirname(mp4), ".parts-"));
  const list = [];
  parts.forEach(([a, b, speed], i) => {
    const part = path.join(dir, `${i}.mp4`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(a), ...(b === null ? [] : ["-to", String(b)]),
      "-i", webm, "-an", "-vf", `setpts=PTS/${speed},scale=1280:-2,fps=25,format=yuv420p`,
      "-c:v", "libx264", "-preset", "medium", "-crf", "26", part]);
    list.push(`file '${part}'`);
  });
  fs.writeFileSync(path.join(dir, "list.txt"), list.join("\n"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(dir, "list.txt"),
    "-c", "copy", "-movflags", "+faststart", mp4]);
  fs.rmSync(dir, { recursive: true, force: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "3", "-i", mp4, "-frames:v", "1", "-q:v", "4",
    mp4.replace(/\.mp4$/, "-poster.jpg")]);
  console.log(`# ${mp4}`);
}
