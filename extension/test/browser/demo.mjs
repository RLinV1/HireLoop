// The home page's demo video: a short, narrated walk through HireLoop on a
// running stack. A fresh account signs up and onboarding reads a sample
// resume, then the Jobs page, a real posting's ATS score, Tailor My Resume
// and Write Cover Letter (on the stack's own model), then the extension
// filling a practice application and a practice Create Account page. It
// never presses Submit or Create Account, and fails a step if a page saw a
// submit. It is a recording, not a test: it checks only what it must to
// move on.
//
//   docker compose -f selfhost/docker-compose.yml up -d --wait
//   CHROME_PATH=/path/to/chromium node test/browser/demo.mjs [out-dir]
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
import { servePages, testCopy, fillAndReview } from "./harness.mjs";
import { Api, ANSWERS } from "./stack.mjs";
import { screencast } from "./screencast.mjs";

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
// While the extension works, the page narrows and Chrome's side panel stands
// beside it, as in a real window: both are recorded and put side by side.
const NARROW = { width: 1020, height: 900 };
const PANEL = { width: SIZE.width - NARROW.width, height: SIZE.height };

const USER = {
  first: "Daniel",
  last: "Okafor",
  email: `daniel.okafor.${Date.now().toString(36)}@example.com`,
  password: "Demo-password-2027",
};

/** What the voice says, scene by scene. The caption on screen is the same
 *  line, so a muted video tells the same story. */
const LINES = {
  upload: "This is HireLoop, a job search app that runs on your own computer. Start by uploading your resume.",
  read: "HireLoop reads it on your own machine and fills in your school, jobs, projects and skills. Fix anything, then save.",
  jobs: "The Jobs page lists real postings from company job boards, scored against your resume.",
  ats: "Open a posting and check your ATS score: how a hiring system's resume screen reads your resume for this job.",
  tailor: "Tailor My Resume rewrites your bullets toward the posting, with a local model or your own Claude.",
  tailored: "You get a tailored copy of your resume to review and edit before you use it.",
  letter: "Write Cover Letter drafts a letter from your experience and the posting.",
  letterDone: "It is saved with your documents, ready to edit.",
  extension: "Now the Chrome extension. It signs in to your own HireLoop server, and nowhere else.",
  fill: "On a job application, press Fill. It fills your details, your answers and your resume file.",
  flags: "Anything it has no saved answer for is flagged for you, never made up.",
  stop: "Then it stops. You check the form and press Submit yourself.",
  account: "On a sign-up page, it fills your email and makes a strong password, saved in your Password Manager. Creating the account is still your click.",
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

const pages = await servePages({ port: PAGE_PORT });
const { work, copy } = testCopy(["http://localhost/*", "http://127.0.0.1/*"]);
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

let shot = 0;
async function snap(name) {
  const file = path.join(OUT, `${String(++shot).padStart(2, "0")}-${name}.png`);
  await page.screenshot({ path: file });
}

/** Shows line `key` as a caption and holds it while the voice says it. */
const spoken = [];
async function say(key, { extra = 400 } = {}) {
  const text = LINES[key];
  await page.evaluate((t) => {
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
  await page.waitForTimeout(hold + extra);
  await page.evaluate(() => document.getElementById("hl-demo-caption")?.remove()).catch(() => {});
}

async function go(url, { settle = 1200 } = {}) {
  await page.goto(/^[a-z-]+:/.test(url) ? url : WEB + url);
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(settle);
}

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
  }
}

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
  await page.waitForTimeout(1000);
  await press("Search All Roles");
  await page.waitForTimeout(500);
  await page.fill("input[placeholder='Search or type a role']", "Software Engineer");
  await page.waitForTimeout(600);
  await page.locator("text=Software Engineer").last().click();
  await press("Done");
  await press("Continue");
  const picks = { "job-type": "Full-Time", level: "New Grad", where: "Hybrid", location: "Not Sure Yet", pay: "$100k+ a year" };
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
  await say("upload", { extra: 0 });
  await page.setInputFiles("input[type=file]", RESUME);
  await page.waitForTimeout(800);
  await press("Read Resume");
  await offCamera(() => page.waitForSelector("h1:has-text('Check what HireLoop found')", { timeout: 300000 }));
  await page.waitForTimeout(500);
  await snap("resume-read");
  await page.mouse.move(400, 500);
  const scroll = (async () => {
    await page.waitForTimeout(1500);
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, 380);
      await page.waitForTimeout(900);
    }
  })();
  await say("read");
  await scroll;
});

// The rest of onboarding, and the answers the extension fills, off camera.
const api = new Api(API);
await step("finish onboarding", () => offCamera(async () => {
  await press("Save Resume");
  await page.waitForTimeout(2000);
  const picks = { authorization: "Yes", sponsorship: "No" };
  for (let i = 0; i < 10 && /onboarding/.test(page.url()); i++) {
    const at = new URL(page.url()).searchParams.get("step");
    if (picks[at]) await press(picks[at]);
    await page.waitForTimeout(400);
    await press("Continue", "Find Jobs", "Skip", "Not Sure Yet", "Decide Later", "Maybe Later");
    await page.waitForTimeout(1500);
  }
  await api.signIn(USER.email, USER.password);
  const id = (await api.call("/auth/me")).data.id;
  await api.call(`/applicants/${id}/autofill-answers`, {
    method: "PATCH",
    body: { ...ANSWERS, gender: "male", hispanic_latino: "no", race: "black_african_american", pronouns: "he_him", languages: ["English"], address_line1: "14 Hillsborough St", postal_code: "27603" },
  });
}));

// ---------- 2. jobs, the ATS score ----------
await step("jobs page", async () => {
  await offCamera(() => go("/jobs", { settle: 2000 }));
  await snap("jobs");
  const scroll = (async () => {
    await page.mouse.move(700, 500);
    await page.waitForTimeout(1800);
    await page.mouse.wheel(0, 500);
  })();
  await say("jobs");
  await scroll;
});

let posting;
await step("a posting and its ATS score", async () => {
  await offCamera(async () => {
    // A software posting with a description that asks for this resume's
    // languages, in the United States.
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
    await go(`/jobs/${posting.id}`, { settle: 1800 });
  });
  const act = (async () => {
    await page.waitForTimeout(2200);
    await press("Check ATS Score");
    await page.waitForSelector("text=/Keyword Match/i", { timeout: 60000 });
    await page.locator("text=/Keyword Match/i").first().scrollIntoViewIfNeeded();
    await page.mouse.wheel(0, -160);
  })();
  await say("ats", { extra: 1200 });
  await act;
  await snap("ats-score");
});

// ---------- 3. Tailor and a cover letter, on the stack's model ----------
await step("tailor the resume", async () => {
  await offCamera(() => go(`/jobs/${posting.id}/tailor`, { settle: 1800 }));
  await say("tailor", { extra: 0 });
  await press("Next");
  await offCamera(() => page.waitForSelector("text=/Keyword Match/", { timeout: 600000 }));
  await page.waitForTimeout(700);
  await press("Tailor Resume");
  await page.waitForTimeout(1200);
  await offCamera(async () => {
    await page.waitForFunction(() => !/Tailoring /.test(document.body.innerText), null, { timeout: 900000 });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(4000);
  });
  await snap("tailored");
  await say("tailored");
});

await step("cover letter", async () => {
  await offCamera(() => go(`/jobs/${posting.id}`, { settle: 1500 }));
  await say("letter", { extra: 0 });
  await press("Write Cover Letter");
  await offCamera(() => page.waitForSelector("text=/Your cover letter is ready|couldn't|Couldn't|failed/", { timeout: 900000 }));
  await page.waitForTimeout(500);
  await page.locator("button:has-text('View')").first().click();
  await offCamera(async () => {
    await page.waitForURL(/cover-letters/, { timeout: 30000, waitUntil: "commit" });
    await page.waitForLoadState("networkidle").catch(() => {});
    await page.waitForTimeout(2500);
  });
  await snap("cover-letter");
  await say("letterDone", { extra: 1200 });
});

// ---------- 4. the extension ----------
const popupUrl = `chrome-extension://${extensionId}/src/popup/popup.html`;
await step("extension: sign in", async () => {
  await offCamera(async () => {
    await go(popupUrl, { settle: 300 });
    await page.waitForSelector("#connect:not([hidden])", { timeout: 10000 });
    // Side panel setup: shown at twice the size so the video can read it.
    await page.addStyleTag({ content: "html{zoom:2} body{margin:30px auto!important}" });
    await page.fill("#api-url", API);
    await page.click("#connect-form button[type=submit]");
    await page.waitForSelector("#sign-in:not([hidden])", { timeout: 15000 });
    await page.fill("#email", USER.email);
  });
  const act = (async () => {
    await page.type("#password", USER.password, { delay: 30 });
    await page.click("#sign-in-form button[type=submit]");
    await page.waitForSelector("#ready:not([hidden])", { timeout: 15000 });
  })();
  await say("extension");
  await act;
  await snap("extension-popup");
});

/** Presses Fill for the demo tab, as the shortcut does, and waits for the panel. */
const sidebar = await context.newPage();
await sidebar.setViewportSize(PANEL);
await sidebar.goto(popupUrl);
const sideRecording = await screencast(context, sidebar, path.join(work, "side-frames"), { t0: started, maxWidth: PANEL.width * 2 });
await page.bringToFront();
/** When the side panel is on screen: [from, to] in recording time. */
const panelShown = [];
async function showPanel(on) {
  await page.setViewportSize(on ? NARROW : SIZE);
  if (on) panelShown.push([now(), null]);
  else if (panelShown.length) panelShown[panelShown.length - 1][1] = now();
}
async function fillPage() {
  const tab = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0].id, page.url());
  await fillAndReview(worker, sidebar, tab);
}

await step("extension: fill an application", async () => {
  await offCamera(async () => {
    await showPanel(true);
    await go(`${PAGES}/demo-application.html`, { settle: 600 });
  });
  const act = (async () => {
    await page.waitForTimeout(2600);
    await fillPage();
  })();
  await say("fill", { extra: 600 });
  await act;
  await snap("application-filled");
  const scroll = (async () => {
    await page.mouse.move(500, 500);
    for (let i = 0; i < 4; i++) {
      await page.mouse.wheel(0, 450);
      await page.waitForTimeout(900);
    }
  })();
  await say("flags");
  await scroll;
  await snap("application-bottom");
  if ((await page.evaluate(() => window.__submitted || false)) || pages.posts.length) throw new Error("the form was submitted");
  await say("stop", { extra: 800 });
});

await step("extension: create account", async () => {
  await offCamera(() => go(`${PAGES}/demo-create-account.html`, { settle: 600 }));
  const act = (async () => {
    await page.waitForTimeout(1500);
    await fillPage();
  })();
  await say("account", { extra: 800 });
  await act;
  await snap("create-account");
  if (pages.posts.length) throw new Error("the form was submitted");
});
await offCamera(() => showPanel(false));

await step("end card", async () => {
  await offCamera(() => go("/", { settle: 1500 }));
  await say("end", { extra: 1200 });
  await snap("end");
});

// ---------- the files ----------
// The timeline first: a failed encode can then be redone by hand.
fs.writeFileSync(path.join(OUT, "timeline.json"), JSON.stringify({ cuts, spoken, panelShown }, null, 2));
const pageRaw = await recording.stop(path.join(OUT, "hireloop-demo-page.mp4"));
const sideRaw = await sideRecording.stop(path.join(OUT, "hireloop-demo-panel.mp4"), {
  width: Math.round((1920 * PANEL.width) / SIZE.width),
  height: 1200,
});
const recorded = pageRaw && withPanel(pageRaw, sideRaw, path.join(OUT, "hireloop-demo-raw.mp4"));
await context.close();
pages.close();
if (recorded) {
  makeMp4(recorded, path.join(OUT, "hireloop-demo.mp4"));
}
console.log(`\n${steps.filter((l) => l.startsWith("ok")).length} of ${steps.length} steps ran`);
console.log(`# demo account: ${USER.email} / ${USER.password}`);
fs.rmSync(work, { recursive: true, force: true });
process.exit(steps.some((l) => l.startsWith("not ok")) ? 1 : 0);

/**
 * The page's recording with the side panel's laid over its right edge while
 * the panel is shown (`panelShown`), as Chrome draws it beside the page.
 */
function withPanel(pageRaw, sideRaw, out) {
  if (!sideRaw || !panelShown.length) return pageRaw;
  const x = Math.round((1920 * NARROW.width) / SIZE.width);
  const on = panelShown.map(([a, b]) => `between(t,${a / 1000},${(b ?? 1e9) / 1000})`).join("+");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", pageRaw, "-i", sideRaw, "-filter_complex",
    `[1:v]drawbox=x=0:y=0:w=2:h=ih:color=0xd9d9e3:t=fill[s];[0:v][s]overlay=x=${x}:y=0:enable='${on}':eof_action=pass,format=yuv420p[v]`,
    "-map", "[v]", "-c:v", "libx264", "-preset", "veryfast", "-crf", "12", out]);
  return out;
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
  const list = keep.map(([a, b], i) => {
    const part = path.join(dir, `${i}.mp4`);
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(a / 1000), ...(b === null ? [] : ["-to", String(b / 1000)]),
      "-i", raw, "-an", "-vf", "scale=1920:-2:flags=lanczos,fps=25,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "21", "-tune", "stillimage", part]);
    return `file '${part}'`;
  });
  fs.writeFileSync(path.join(dir, "list.txt"), list.join("\n"));
  const silent = path.join(dir, "silent.mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(dir, "list.txt"), "-c", "copy", silent]);
  const clips = spoken.filter((s) => voice[s.key]);
  if (!clips.length) {
    fs.renameSync(silent, mp4);
  } else {
    const inputs = clips.flatMap((s) => ["-i", path.join(voiceDir, `${s.key}.wav`)]);
    const delays = clips.map((s, i) => `[${i + 1}:a]adelay=${Math.round(place(s.at))}:all=1[a${i}]`);
    const graph = `${delays.join(";")};${clips.map((_, i) => `[a${i}]`).join("")}amix=inputs=${clips.length}:normalize=0,apad[aout]`;
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", silent, ...inputs, "-filter_complex", graph,
      "-map", "0:v", "-map", "[aout]", "-c:v", "copy", "-c:a", "aac", "-b:a", "96k", "-shortest", "-movflags", "+faststart", mp4]);
  }
  fs.rmSync(dir, { recursive: true, force: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", "4", "-i", mp4, "-frames:v", "1", "-q:v", "4",
    mp4.replace(/\.mp4$/, "-poster.jpg")]);
  console.log(`# ${mp4}`);
}
