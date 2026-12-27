// The home page's demo video: one job application from start to end, on a
// running stack and real job postings. A fresh account uploads a sample
// resume, tailors it to a posting (on the stack's own model) and presses Auto
// Apply. The extension opens each real application in its own tab and fills
// it, drafts a written question, and stops. The Tracker then shows the jobs
// In Progress. The applicant is made up. Nothing reaches a job site: every
// request that would send data there is blocked, the resume file too, and it
// never presses Submit. It is a recording, not a test: it checks only what
// it must to move on.
//
//   docker compose -f selfhost/docker-compose.yml up -d --wait
//   CHROME_PATH=/path/to/chromium DEMO_POSTINGS=<link>,<link> node test/browser/demo.mjs [out-dir]
//
// DEMO_POSTINGS: the apply links of one to five postings the stack lists. The
// resume is tailored to the first, whose form is reviewed on screen; it needs
// a written question. Ashby links are the only ones tried.
//
// Settings (environment): HIRELOOP_API, HIRELOOP_WEB, HIRELOOP_MAILPIT,
// HIRELOOP_SUPABASE, HIRELOOP_ENV (selfhost/.env, for the anon key), and
// for the voice DEMO_TTS_PYTHON (a python with kokoro-onnx and soundfile)
// with DEMO_TTS_MODELS (the folder with Kokoro's model files; see
// demo-tts.py). Without them the video has captions and no voice.
//
// Output in out-dir (default ./demo-out): hireloop-demo.mp4 (the cut: setup
// and model waits removed, narration mixed in; needs ffmpeg),
// hireloop-demo-poster.jpg, hireloop-demo.webm (the raw recording) and one
// PNG per scene. The demo account is kept so you can sign in as it.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";
import { testCopy } from "./harness.mjs";
import { Api, ANSWERS } from "./stack.mjs";
import { screencast } from "./screencast.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "../../..");
const API = process.env.HIRELOOP_API || "http://localhost:8000";
const WEB = process.env.HIRELOOP_WEB || "http://localhost:3000";
const MAILPIT = process.env.HIRELOOP_MAILPIT || "http://localhost:8025";
const SUPABASE = process.env.HIRELOOP_SUPABASE || "http://localhost:54321";
const ENV_FILE = process.env.HIRELOOP_ENV || path.join(repo, "selfhost/.env");
const POSTINGS = (process.env.DEMO_POSTINGS || "").split(",").map((u) => u.trim()).filter(Boolean);
if (!POSTINGS.length) throw new Error("DEMO_POSTINGS names no posting");
const OUT = path.resolve(process.argv[2] || "demo-out");
const RESUME = path.join(repo, "backend/data/reading_set/12_latex_jakes.pdf");
const SIZE = { width: 1440, height: 900 };
// While the extension works, the page narrows and Chrome's side panel stands
// beside it, as in a real window: both are recorded and put side by side.
const NARROW = { width: 1020, height: 900 };
const PANEL = { width: SIZE.width - NARROW.width, height: SIZE.height };

const USER = {
  first: "Kevin",
  last: "Tran",
  email: `kevin.tran.${Date.now().toString(36)}@example.com`,
  password: "Demo-password-2027",
};

/** What the voice says, scene by scene. The caption on screen is the same
 *  line, so a muted video tells the same story. */
const LINES = {
  upload: "This is HireLoop. It runs on your own computer. Start by uploading your resume.",
  read: "HireLoop reads it on your machine and fills in your school, jobs, projects and skills.",
  jobs: "The Jobs page lists real postings from company job boards, scored against your resume.",
  tailor: "Pick a job and press Tailor My Resume. A model on your own computer fits your resume to the posting.",
  tailored: "Check each change, then finish. Your tailored resume is saved.",
  queue: "Now press Auto Apply. It uses the resume you just tailored.",
  run: "The HireLoop Chrome extension opens each real application in its own tab and fills it.",
  fill: "Here is the real form, with your details, your answers and your tailored resume filled in.",
  ran: "Each job then says if it is ready, or what it still needs from you.",
  draft: "This one asks a written question. Press Autofill with HireLoop AI, and your own model drafts an answer.",
  drafted: "Edit it until it sounds like you.",
  stop: "The extension stops here. You check the form and press Submit yourself.",
  tracker: "Your Tracker updates on its own. Each job is In Progress, with your answers saved.",
  applied: "When you submit, the job moves to Applied. Then follow it to interviews and an offer.",
  end: "HireLoop is free and open source. Your data stays on your computer.",
};

fs.mkdirSync(OUT, { recursive: true });
const anon = /^ANON_KEY=(.*)$/m.exec(fs.readFileSync(ENV_FILE, "utf8"))?.[1]?.trim();
if (!anon) throw new Error(`no ANON_KEY in ${ENV_FILE}`);

// ---------- the voice, made before the recording so each caption holds for its line ----------
const voiceDir = path.join(OUT, "voice");
let voice = {};
if (process.env.DEMO_TTS_PYTHON && process.env.DEMO_TTS_MODELS) {
  fs.mkdirSync(voiceDir, { recursive: true });
  const linesFile = path.join(voiceDir, "lines.json");
  fs.writeFileSync(linesFile, JSON.stringify(LINES, null, 2));
  console.log("# speaking the narration");
  const out = execFileSync(process.env.DEMO_TTS_PYTHON,
    ["-I", path.join(here, "demo-tts.py"), process.env.DEMO_TTS_MODELS, linesFile, voiceDir], { encoding: "utf8" });
  voice = JSON.parse(out.trim().split("\n").pop());
} else {
  console.log("# no DEMO_TTS_PYTHON / DEMO_TTS_MODELS: captions only, no voice");
}

const { work, copy } = testCopy(["http://localhost/*", "http://127.0.0.1/*", "https://*/*"]);
const context = await chromium.launchPersistentContext(path.join(work, "profile"), {
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  viewport: SIZE,
  // Twice the pixels, recorded by screencast.mjs: Playwright's recordVideo
  // made soft text (2026-12-12).
  deviceScaleFactor: 2,
  args: [`--disable-extensions-except=${copy}`, `--load-extension=${copy}`, "--no-sandbox", "--no-proxy-server"],
});
let [worker] = context.serviceWorkers();
if (!worker) worker = await context.waitForEvent("serviceworker", { timeout: 15000 });
const extensionId = new URL(worker.url()).host;

// Nothing is sent to a job site: only reads pass, as in live.mjs.
const blocked = [];
function isGraphqlRead(req) {
  if (req.method() !== "POST" || !/graphql/i.test(req.url())) return false;
  try {
    const body = JSON.parse(req.postData() || "");
    return [body].flat().every((op) => typeof op.query === "string" && /^\s*query\b/.test(op.query));
  } catch {
    return false;
  }
}
await context.route("**/*", (route) => {
  const req = route.request();
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(req.url()) || req.url().startsWith("chrome-extension://");
  if (local || ["GET", "HEAD", "OPTIONS"].includes(req.method()) || isGraphqlRead(req)) return route.continue();
  blocked.push(`${req.method()} ${req.url().slice(0, 120)}`);
  return route.abort();
});

await context.addInitScript(() => {
  if (window !== window.top || !location.protocol.startsWith("http")) return;
  let pointer;
  const svg = (name, attributes) => {
    const el = document.createElementNS("http://www.w3.org/2000/svg", name);
    for (const [key, value] of Object.entries(attributes)) el.setAttribute(key, value);
    return el;
  };
  const fixed = (el, z) => {
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = `position:fixed;left:0;top:0;z-index:${z};pointer-events:none;`;
    document.documentElement.appendChild(el);
    return el;
  };
  addEventListener("mousemove", (e) => {
    if (!pointer?.isConnected) {
      pointer = fixed(svg("svg", { width: 34, height: 34, viewBox: "0 0 24 24" }), 2147483647);
      pointer.style.filter = "drop-shadow(0 2px 3px rgba(0,0,0,.35))";
      pointer.appendChild(svg("path", { d: "M3 2 L3 18.5 L7.4 14.6 L10.2 21 L13.3 19.6 L10.5 13.4 L16.5 13 Z", fill: "#111", stroke: "#fff", "stroke-width": 1.5, "stroke-linejoin": "round" }));
    }
    pointer.style.transform = `translate(${e.clientX - 4}px, ${e.clientY - 3}px)`;
  }, true);
  addEventListener("mousedown", (e) => {
    const ring = fixed(document.createElement("div"), 2147483646);
    ring.style.cssText += `left:${e.clientX - 28}px;top:${e.clientY - 28}px;width:56px;height:56px;border-radius:50%;border:4px solid #f97316;background:rgba(249,115,22,.25);box-sizing:border-box;`;
    ring.animate([{ transform: "scale(.3)", opacity: 1 }, { transform: "scale(1.15)", opacity: 0 }], { duration: 650, easing: "ease-out" }).onfinish = () => ring.remove();
  }, true);
});

// One tab carries the whole video (Playwright records each page apart).
const page = context.pages()[0] || (await context.newPage());
page.setDefaultTimeout(30000);
const recording = await screencast(context, page, path.join(work, "frames"));
const started = recording.t0;
const now = () => Date.now() - started;

// ---------- the cut: stretches of the recording that the MP4 leaves out ----------
const cuts = [];
let cutFrom = null;
/** Leaves what `fn` records out of the MP4: setup, and the model's waits. */
async function offCamera(fn) {
  const nested = cutFrom !== null;
  if (!nested) cutFrom = now();
  try {
    return await fn();
  } finally {
    if (!nested) {
      cuts.push([cutFrom, now()]);
      cutFrom = null;
    }
  }
}

let view = page;
let shot = 0;
async function snap(name) {
  const file = path.join(OUT, `${String(++shot).padStart(2, "0")}-${name}.png`);
  await view.screenshot({ path: file });
}

/** Shows line `key` as a caption and holds it while the voice says it. */
const spoken = [];
async function say(key, { extra = 400 } = {}) {
  const text = LINES[key];
  const on = view;
  await on.evaluate((t) => {
    let bar = document.getElementById("hl-demo-caption");
    if (!bar) {
      bar = document.createElement("div");
      bar.id = "hl-demo-caption";
      bar.style.cssText = "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483647;" +
        "max-width:min(980px,86%);padding:12px 22px;border-radius:14px;background:rgba(24,16,48,.9);color:#fff;" +
        "font:500 20px/1.4 system-ui,sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.25);pointer-events:none;text-align:center";
      document.documentElement.appendChild(bar);
    }
    bar.textContent = t;
  }, text).catch(() => {});
  if (cutFrom === null) spoken.push({ key, at: now() });
  const words = text.split(/\s+/).length;
  const hold = voice[key] ? voice[key] * 1000 : words * 330;
  await on.waitForTimeout(hold + extra);
  await on.evaluate(() => document.getElementById("hl-demo-caption")?.remove()).catch(() => {});
}

/** A small label in the corner of `tab`, so the video says what is real. */
async function note(tab, text, bottom = 16) {
  await tab.evaluate(({ t, bottom }) => {
    document.getElementById("hl-demo-note")?.remove();
    const label = document.createElement("div");
    label.id = "hl-demo-note";
    label.textContent = t;
    label.style.cssText = `position:fixed;left:16px;bottom:${bottom}px;z-index:2147483646;background:#fff7dd;border:1px solid #e9cf74;` +
      "border-radius:8px;padding:5px 10px;font:13px/1.5 system-ui,sans-serif;color:#5b4a10;pointer-events:none";
    document.documentElement.appendChild(label);
  }, { t: text, bottom });
}

async function front(tab, size) {
  await tab.bringToFront();
  await tab.setViewportSize({ width: size.width - 1, height: size.height });
  await tab.setViewportSize(size);
  await tab.waitForTimeout(700);
}

const pointerAt = new Map();
async function glide(tab, x, y) {
  const from = pointerAt.get(tab) || { x: 1000, y: 560 };
  const count = cutFrom === null ? 24 : 1;
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    const eased = t * t * (3 - 2 * t);
    await tab.mouse.move(from.x + (x - from.x) * eased, from.y + (y - from.y) * eased);
    if (count > 1) await tab.waitForTimeout(22);
  }
  pointerAt.set(tab, { x, y });
}

async function scrollDown(tab, distance) {
  let done = 0;
  for (let i = 1; i <= 30; i++) {
    const t = i / 30;
    const next = Math.round(distance * t * t * (3 - 2 * t));
    if (next > done) await tab.mouse.wheel(0, next - done);
    done = next;
    await tab.waitForTimeout(20);
  }
}

async function tapAt(tab, x, y) {
  await glide(tab, x, y);
  await tab.waitForTimeout(200);
  await tab.mouse.down();
  await tab.waitForTimeout(120);
  await tab.mouse.up();
  await tab.waitForTimeout(350);
}

async function tap(locator) {
  await locator.waitFor({ state: "visible" });
  await locator.scrollIntoViewIfNeeded();
  const box = await locator.boundingBox();
  await tapAt(locator.page(), box.x + box.width / 2, box.y + box.height / 2);
}

async function go(url, { settle = 1200 } = {}) {
  await page.goto(/^[a-z-]+:/.test(url) ? url : WEB + url);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(settle);
  const at = pointerAt.get(page);
  if (at) await page.mouse.move(at.x, at.y);
}

/** Clicks the first enabled button whose text is one of `names`. */
async function press(...names) {
  for (const n of names) {
    const b = page.locator(`button:has-text("${n}"):enabled`).first();
    if (await b.count()) {
      await (cutFrom === null ? tap(b) : b.click());
      return n;
    }
  }
  throw new Error(`none of ${names.join(", ")} on ${page.url()}`);
}

const steps = [];
async function step(name, fn) {
  try {
    await fn();
    steps.push(`ok - ${name}`);
    console.log(`ok - ${name}`);
  } catch (err) {
    steps.push(`not ok - ${name}`);
    console.log(`not ok - ${name}\n  ${String(err.stack || err).split("\n").slice(0, 6).join("\n  ")}`);
    await page.screenshot({ path: path.join(OUT, `error-${name.replace(/\W+/g, "-")}.png`) }).catch(() => {});
    await context.close().catch(() => {});
    process.exit(1);
  }
}

const api = new Api(API);
let applicantId;

// ---------- setup, off camera: sign up, confirm, sign in, the first questions ----------
await step("sign up and sign in", () => offCamera(async () => {
  await go("/signup");
  await page.fill("#first-name", USER.first);
  await page.fill("#last-name", USER.last);
  await page.fill("#email", USER.email);
  await page.fill("#password", USER.password);
  await page.fill("#confirm-password", USER.password);
  await page.click("button:has-text('Create Account')");
  await page.waitForTimeout(1500);
  let msg;
  for (let i = 0; i < 20 && !msg; i++) {
    const res = await fetch(`${MAILPIT}/api/v1/search?query=${encodeURIComponent(`to:${USER.email}`)}`).then((r) => r.json());
    msg = res.messages && res.messages[0];
    if (!msg) await new Promise((r) => setTimeout(r, 500));
  }
  if (!msg) throw new Error("no confirmation email in Mailpit");
  const full = await fetch(`${MAILPIT}/api/v1/message/${msg.ID}`).then((r) => r.json());
  const m = /token_hash=([\w-]+)&(?:amp;)?type=(\w+)/.exec(full.HTML + full.Text);
  const res = await fetch(`${SUPABASE}/auth/v1/verify`, {
    method: "POST",
    headers: { apikey: anon, "Content-Type": "application/json" },
    body: JSON.stringify({ type: m[2], token_hash: m[1] }),
  });
  if (!res.ok) throw new Error(`verify ${res.status}`);
  await go("/login");
  await page.fill("#email", USER.email);
  await page.fill("#password", USER.password);
  await page.click("button[type=submit]:has-text('Sign In')");
  await page.waitForURL((u) => !u.pathname.startsWith("/login"), { timeout: 30000 });
  await page.waitForURL(/onboarding/, { timeout: 15000 });
  await api.signIn(USER.email, USER.password);
  applicantId = (await api.call("/auth/me")).data.id;
  await page.waitForTimeout(1000);
  await press("Search All Roles");
  await page.waitForTimeout(500);
  await page.fill("input[placeholder='Search or type a role']", "Software Engineer");
  await page.waitForTimeout(600);
  await page.locator("text=Software Engineer").last().click();
  await press("Done");
  await press("Continue");
  const picks = { "job-type": "Full-Time", level: "New Grad" };
  for (let i = 0; i < 6 && !/step=resume/.test(page.url()); i++) {
    await page.waitForTimeout(700);
    const at = new URL(page.url()).searchParams.get("step");
    await press(picks[at] || "Not Sure Yet");
    await page.waitForTimeout(400);
    if (!/step=resume/.test(page.url()) && new URL(page.url()).searchParams.get("step") === at) await press("Continue");
  }
  await page.waitForTimeout(700);
  await press("Yes, I have one");
  await press("Continue");
  await page.waitForTimeout(1000);
}));

// ---------- 1. the resume ----------
await step("upload and read the resume", async () => {
  await glide(page, 1000, 560);
  await say("upload", { extra: 0 });
  const [chooser] = await Promise.all([page.waitForEvent("filechooser"), tap(page.locator("text=choose a file").first())]);
  await chooser.setFiles({ name: "Kevin_Tran_Resume.pdf", mimeType: "application/pdf", buffer: fs.readFileSync(RESUME) });
  await page.waitForTimeout(800);
  await press("Read Resume");
  await offCamera(() => page.waitForSelector("h1:has-text('Check what HireLoop found')", { timeout: 900000 }));
  await page.waitForTimeout(500);
  await snap("resume-read");
  await glide(page, 400, 500);
  const scroll = (async () => {
    await page.waitForTimeout(1500);
    for (let i = 0; i < 4; i++) {
      await scrollDown(page, 380);
      await page.waitForTimeout(300);
    }
  })();
  await say("read");
  await scroll;
  await press("Save Resume");
});

// The rest of onboarding, and the answers the extension fills, off camera.
await step("finish onboarding", () => offCamera(async () => {
  await page.waitForURL((u) => !/step=resume/.test(u.href), { timeout: 300000 });
  await page.waitForTimeout(1000);
  const picks = { authorization: "Yes", sponsorship: "No" };
  for (let i = 0; i < 10 && /onboarding/.test(page.url()); i++) {
    const at = new URL(page.url()).searchParams.get("step");
    if (picks[at]) await press(picks[at]);
    await page.waitForTimeout(400);
    await press("Continue", "Find Jobs", "Skip", "Not Sure Yet", "Decide Later", "Maybe Later");
    await page.waitForTimeout(1500);
  }
  await api.call(`/applicants/${applicantId}/ai/local`, { method: "PUT", body: { enabled: true } });
  await api.call(`/applicants/${applicantId}/autofill-answers`, {
    method: "PATCH",
    body: { ...ANSWERS, gender: "declined", hispanic_latino: "declined", race: "declined", pronouns: "declined", languages: ["English"] },
  });
  await api.call(`/applicants/${applicantId}/profile`, {
    method: "PATCH",
    body: { location: "Stony Brook, NY", linkedin_url: "https://www.linkedin.com/in/kevin-tran-demo" },
  });
}));

// ---------- 2. the Jobs page ----------
const jobs = [];
await step("jobs page", async () => {
  await offCamera(async () => {
    for (const url of POSTINGS) {
      const { data } = await api.call("/jobs/listed-by-link", { method: "POST", body: { url } });
      jobs.push((await api.call(`/jobs/${data.job_id}`)).data);
    }
    pointerAt.set(page, { x: 1340, y: 500 });
    await go("/jobs", { settle: 2000 });
    await scrollDown(page, 500);
    await page.waitForTimeout(600);
  });
  if (await page.locator("text=No Jobs Match These Filters").count()) throw new Error("the Jobs page is empty");
  await say("jobs");
  await snap("jobs");
});

// ---------- the extension signs in, off camera ----------
const popupUrl = `chrome-extension://${extensionId}/src/popup/popup.html`;
const sidebar = await context.newPage();
await sidebar.setViewportSize(PANEL);
await step("extension: sign in", () => offCamera(async () => {
  await sidebar.goto(popupUrl);
  await sidebar.waitForSelector("#connect:not([hidden])", { timeout: 10000 });
  await sidebar.click("#server-settings");
  await sidebar.fill("#api-url", API.replace("//127.0.0.1", "//localhost"));
  await sidebar.click("#connect-form button[type=submit]");
  await sidebar.waitForSelector("#sign-in:not([hidden])", { timeout: 15000 });
  await sidebar.fill("#email", USER.email);
  await sidebar.fill("#password", USER.password);
  await sidebar.click("#sign-in-form button[type=submit]");
  await sidebar.waitForSelector("#ready:not([hidden])", { timeout: 15000 });
}));
const sideRecording = await screencast(context, sidebar, path.join(work, "side-frames"), { t0: started, maxWidth: PANEL.width * 2 });
await offCamera(() => front(page, SIZE));
/** When the side panel is on screen: [from, to] in recording time. */
const panelShown = [];

// ---------- 3. Tailor, on the stack's model ----------
await step("tailor the resume", async () => {
  await tap(page.locator(`a[href*="/jobs/${jobs[0].id}"]:not([aria-hidden])`).first());
  await offCamera(async () => {
    await page.waitForURL((u) => u.pathname === `/jobs/${jobs[0].id}`);
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.mouse.wheel(0, -3000);
    await page.waitForTimeout(1800);
  });
  await note(page, "Real job postings. Made-up applicant.");
  await snap("posting");
  const open = (async () => {
    await page.waitForTimeout(3200);
    await tap(page.locator("text=Tailor My Resume").first());
    await page.waitForURL(/\/tailor/, { waitUntil: "commit" });
  })();
  await say("tailor", { extra: 0 });
  await open;
  await offCamera(() => page.waitForTimeout(2500));
  await page.waitForTimeout(900);
  await press("Next");
  await offCamera(() => page.waitForSelector("text=/Keyword Match/", { timeout: 600000 }));
  await page.waitForTimeout(1200);
  await press("Tailor Resume");
  await page.waitForTimeout(1200);
  await offCamera(async () => {
    await page.waitForFunction(() => !/Tailoring /.test(document.body.innerText), null, { timeout: 1800000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(4000);
  });
  if (/Tailor couldn't|couldn't reach/i.test(await page.evaluate(() => document.body.innerText))) throw new Error("Tailor did not finish");
  if (await page.locator("text=No suggestions left").count()) throw new Error("the model changed nothing");
  await snap("tailored");
  await say("tailored", { extra: 0 });
  await press("Finish");
  await page.waitForTimeout(2200);
  await snap("tailored-ready");
});

// ---------- 4. Auto Apply ----------
/** Job tabs laid over the page while they are in front: {raw, from, to, width}. */
const layers = [];
const recordings = [];
let formTab;
await step("auto apply: the extension fills the real forms", async () => {
  await offCamera(async () => {
    for (const job of jobs.slice(1)) await api.call(`/applicants/${applicantId}/applications`, { method: "POST", body: { job_id: job.id } });
  });
  const first = new URL(POSTINGS[0]).pathname;
  const opened = new Promise((resolve) => {
    context.on("page", (tab) => {
      tab.waitForURL((u) => u.pathname === first, { waitUntil: "commit", timeout: 60000 }).then(() => resolve(tab), () => {});
    });
  });
  await say("queue", { extra: 0 });
  await tap(page.getByRole("dialog").locator("button:has-text('Auto Apply')").first());
  await page.waitForTimeout(1500);
  await snap("auto-apply-pressed");
  await tap(page.getByRole("dialog").getByRole("button", { name: "Close" }));
  await tap(page.locator("nav a:has-text('Auto Apply'):visible").first());
  await offCamera(async () => {
    await page.waitForURL(/\/auto-apply/);
    await page.waitForTimeout(500);
    await note(page, "Real job postings. Made-up applicant.");
  });
  await snap("auto-apply-filling");
  await say("run", { extra: 400 });
  const statuses = page.getByRole("button", { name: /^(Ready to Submit|Needs Your Input|\d+ Questions? to Write)$/ });
  await offCamera(async () => {
    for (let i = 0; i < 90 && (await statuses.count()) < jobs.length; i++) await page.waitForTimeout(1000);
  });
  if ((await statuses.count()) < jobs.length) throw new Error("not every queue tab was filled");
  formTab = await opened;
  await page.waitForTimeout(600);
  await snap("auto-apply-filled");
  await say("ran", { extra: 900 });
});

// ---------- 5. the real form, beside the side panel ----------
await step("the real form", async () => {
  const row = page.locator("li, tr").filter({ hasText: jobs[0].title }).getByRole("button", { name: /Ready to Submit|Needs Your Input|to Write/ });
  await tap(row.first());
  await offCamera(async () => {
    await page.setViewportSize(NARROW);
    await front(formTab, NARROW);
    recordings.push({ raw: path.join(OUT, "hireloop-demo-tab.mp4"), take: await screencast(context, formTab, path.join(work, "tab-frames"), { t0: started, maxWidth: NARROW.width * 2 }) });
    await note(formTab, "Real job posting. Made-up applicant. Nothing is sent.", 112);
    await formTab.evaluate(() => scrollTo(0, 0));
    const toast = formTab.locator("div:has(> p:text('failed to upload')) > button");
    for (let i = 0; i < 5 && (await toast.count()); i++) {
      await toast.first().dispatchEvent("click");
      await formTab.waitForTimeout(700);
    }
    if (await toast.count()) throw new Error("the site's upload message stays open");
    await sidebar.waitForSelector(".review:not([hidden])", { timeout: 15000 });
    await formTab.waitForTimeout(800);
    panelShown.push([now(), null]);
    layers.push({ raw: recordings[0].raw, from: now(), to: null });
  });
  view = formTab;
  const question = formTab.locator("textarea:visible").last();
  const down = (async () => {
    await glide(formTab, 560, 450);
    await formTab.waitForTimeout(1600);
    for (let i = 0; i < 4; i++) {
      await scrollDown(formTab, 260);
      await formTab.waitForTimeout(300);
    }
  })();
  await say("fill", { extra: 900 });
  await down;
  await snap("real-form-filled");
  await question.evaluate((box) => box.scrollIntoView({ behavior: "smooth", block: "center" }));
  await formTab.waitForTimeout(900);
  const box = await question.boundingBox();
  await say("draft", { extra: 0 });
  await glide(formTab, box.x + box.width - 40, box.y + 19);
  await snap("question-button");
  await tapAt(formTab, box.x + box.width - 40, box.y + 19);
  await formTab.waitForTimeout(1200);
  await offCamera(async () => {
    const until = Date.now() + 900000;
    while (!(await question.inputValue()) && Date.now() < until) await formTab.waitForTimeout(1000);
  });
  if (!(await question.inputValue())) throw new Error("no answer was drafted");
  await formTab.waitForTimeout(400);
  await snap("question-drafted");
  await say("drafted", { extra: 1800 });
  await scrollDown(formTab, 700);
  await formTab.waitForTimeout(500);
  await say("stop", { extra: 900 });
  await snap("real-form-end");
  await sidebar.screenshot({ path: path.join(OUT, "panel.png") });
  await offCamera(async () => {
    await formTab.waitForTimeout(4500);
    layers[layers.length - 1].to = panelShown[panelShown.length - 1][1] = now();
    view = page;
    await front(page, SIZE);
  });
});

// ---------- 6. the Tracker ----------
await step("the tracker", async () => {
  await page.waitForTimeout(500);
  await tap(page.locator("nav a:has-text('Tracker'):visible").first());
  await offCamera(async () => {
    await go("/applications?view=board", { settle: 2000 });
    await page.locator(`text=${jobs[0].title}`).first().waitFor({ timeout: 15000 });
    await note(page, "Real job postings. Made-up applicant.");
  });
  await snap("tracker");
  await say("tracker", { extra: 900 });
  await glide(page, 520, 300);
  await say("applied", { extra: 900 });
});

await step("end card", async () => {
  pointerAt.set(page, { x: 1390, y: 760 });
  await offCamera(() => go("/", { settle: 1500 }));
  await say("end", { extra: 1200 });
  await snap("end");
});

// ---------- the files ----------
// The timeline first: a failed encode can then be redone by hand.
fs.writeFileSync(path.join(OUT, "timeline.json"), JSON.stringify({ cuts, spoken, panelShown, layers }, null, 2));
const pageRaw = await recording.stop(path.join(OUT, "hireloop-demo-page.mp4"));
for (const { raw, take } of recordings) await take.stop(raw, { width: overWidth(NARROW.width), height: 1200 });
const sideRaw = await sideRecording.stop(path.join(OUT, "hireloop-demo-panel.mp4"), {
  width: overWidth(PANEL.width),
  height: 1200,
});
const recorded = pageRaw && withPanel(pageRaw, sideRaw, path.join(OUT, "hireloop-demo-raw.mp4"));
await context.close();
if (recorded) {
  makeMp4(recorded, path.join(OUT, "hireloop-demo.mp4"));
}
console.log(`# blocked requests to job sites: ${blocked.length}`);
for (const b of new Set(blocked)) console.log(`  ${b}`);
console.log(`\n${steps.filter((l) => l.startsWith("ok")).length} of ${steps.length} steps ran`);
console.log(`# demo account: ${USER.email} / ${USER.password}`);
fs.rmSync(work, { recursive: true, force: true });
process.exit(steps.some((l) => l.startsWith("not ok")) ? 1 : 0);

/**
 * The page's recording with the side panel's laid over its right edge while
 * the panel is shown (`panelShown`), as Chrome draws it beside the page, and
 * an Auto Apply tab's (`layers`) over the rest while that tab is in front.
 */
function withPanel(pageRaw, sideRaw, out) {
  const span = ([a, b]) => `between(t,${a / 1000},${(b ?? 1e9) / 1000})`;
  const over = layers.map((l) => ({ raw: l.raw, x: 0, on: span([l.from, l.to]) }));
  if (sideRaw && panelShown.length) over.push({ raw: sideRaw, x: overWidth(NARROW.width), on: panelShown.map(span).join("+"), edge: true });
  if (!over.length) return pageRaw;
  const graph = over.map(({ x, on, edge }, i) =>
    `[${i + 1}:v]${edge ? "drawbox=x=0:y=0:w=2:h=ih:color=0xd9d9e3:t=fill" : "null"}[s${i}];` +
    `[${i ? `v${i - 1}` : "0:v"}][s${i}]overlay=x=${x}:y=0:enable='${on}':eof_action=pass[v${i}]`).join(";");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", pageRaw, ...over.flatMap((o) => ["-i", o.raw]), "-filter_complex",
    `${graph};[v${over.length - 1}]format=yuv420p[v]`, "-map", "[v]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", out]);
  return out;
}

function overWidth(css) {
  return Math.round((1920 * css) / SIZE.width);
}

/**
 * The MP4: the recording without the cut stretches, 1920 px wide, with each
 * narration line placed where its caption shows, and a poster frame. One
 * encode per kept stretch, then a lossless join (one filter graph over the
 * whole recording ran out of memory). Needs ffmpeg on PATH.
 */
function makeMp4(raw, mp4) {
  try {
    execFileSync("ffmpeg", ["-version"], { stdio: "ignore" });
  } catch {
    console.log("# no ffmpeg: kept the WebM only");
    return;
  }
  const merged = [];
  for (const [a, b] of [...cuts].sort((x, y) => x[0] - y[0])) {
    const last = merged[merged.length - 1];
    if (last && a <= last[1]) last[1] = Math.max(last[1], b);
    else merged.push([a, b]);
  }
  const keep = [];
  let at = 0;
  for (const [a, b] of merged) {
    if (a - at > 100) keep.push([at, a]);
    at = b;
  }
  keep.push([at, null]);
  // Where a moment of the recording lands in the cut.
  const place = (t) => {
    let out = 0;
    for (const [a, b] of keep) {
      if (b === null || t < b) return out + Math.max(0, t - a);
      out += b - a;
    }
    return out;
  };
  const dir = fs.mkdtempSync(path.join(OUT, ".parts-"));
  const parts = keep.map(([a, b], i) => {
    const part = path.join(dir, `${i}.mp4`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(a / 1000), ...(b === null ? [] : ["-to", String(b / 1000)]),
      "-i", raw, "-an", "-vf", "scale=1920:-2:flags=lanczos,fps=25,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-tune", "stillimage", part]);
    return part;
  });
  const silent = path.join(dir, "silent.mp4");
  fs.writeFileSync(path.join(dir, "list.txt"), parts.map((part) => `file '${part}'`).join("\n"));
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(dir, "list.txt"), "-c", "copy", silent]);
  const clips = spoken.filter((s) => voice[s.key]);
  if (!clips.length) {
    fs.renameSync(silent, mp4);
  } else {
    const inputs = clips.flatMap((s) => ["-i", path.join(voiceDir, `${s.key}.wav`)]);
    const delays = clips.map((s, i) => `[${i}:a]adelay=${Math.round(place(s.at))}:all=1[a${i}]`);
    const length = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", silent]).toString().trim();
    const graph = `${delays.join(";")};${clips.map((_, i) => `[a${i}]`).join("")}amix=inputs=${clips.length}:normalize=0,apad=whole_dur=${length}[aout]`;
    const mix = path.join(dir, "voice.wav");
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", ...inputs, "-filter_complex", graph, "-map", "[aout]", "-t", length, mix], { timeout: 120000 });
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", silent, "-i", mix, "-map", "0:v", "-map", "1:a",
      "-c:v", "copy", "-c:a", "aac", "-ar", "48000", "-b:a", "96k", "-movflags", "+faststart", mp4], { timeout: 120000 });
  }
  fs.rmSync(dir, { recursive: true, force: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "4", "-i", mp4, "-frames:v", "1", "-q:v", "4",
    mp4.replace(/\.mp4$/, "-poster.jpg")]);
  console.log(`# ${mp4}`);
}
