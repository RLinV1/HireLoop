// Fills one live job page with the extension and stops: it never presses
// Submit or Create Account, and it blocks every request that would send
// data to the job site (anything but GET/HEAD, or a GraphQL query that only
// reads, such as Ashby's job and form, to a host other than the local stack). Prints what was filled and saves a screenshot.
//
//   docker compose -f selfhost/docker-compose.yml up -d --wait
//   CHROME_PATH=/path/to/chromium node test/browser/live.mjs <job page URL>
//
// Settings (environment): HIRELOOP_API (default http://localhost:8000),
// PROXY (a proxy for the job site, e.g. http://127.0.0.1:3128),
// SHOT (screenshot path, default live.png), RECORD (an .mp4 path, needs ffmpeg: records
// the job page from load to the filled form, scrolling through it, for the
// demo video; frontend/docs/demo-video.md), ALLOW_UPLOAD=1 (let the job
// site store the test applicant's resume file, as it does the moment a person
// picks one: a GraphQL mutation or POST/PUT that names an upload or file, and
// a PUT to a storage host. Anything naming submit or apply stays blocked).
import { testCopy, launch, fillAndReview } from "./harness.mjs";
import { Api, seedApplicant, PERSON } from "./stack.mjs";
import { screencast } from "./screencast.mjs";

const target = process.argv[2];
if (!target || !target.startsWith("https://")) {
  console.error("usage: node test/browser/live.mjs https://<job page>");
  process.exit(2);
}
const API = process.env.HIRELOOP_API || "http://localhost:8000";
const jobHost = new URL(target).host;

const api = new Api(API);
PERSON.email = `jordan.rivera.${Date.now()}@example.com`;
const seeded = await seedApplicant(api);
console.log(`# applicant ${seeded.id} (${PERSON.email})`);

const { work, copy } = testCopy(["http://localhost/*", `https://${jobHost}/*`], { openPanel: true });
const args = process.env.PROXY ? [`--proxy-server=${process.env.PROXY}`, "--proxy-bypass-list=localhost;127.0.0.1"] : [];
const { context, worker, extensionId } = await launch(copy, work, { args, video: Boolean(process.env.RECORD) });

function isGraphqlRead(req) {
  if (req.method() !== "POST" || !/graphql/i.test(req.url())) return false;
  try {
    const body = JSON.parse(req.postData() || "");
    return [body].flat().every((op) => typeof op.query === "string" && /^\s*query\b/.test(op.query));
  } catch {
    return false;
  }
}

const ALLOW_UPLOAD = process.env.ALLOW_UPLOAD === "1";
const SENDS = /submit|apply|application(?!s?file)|candidate/i;
function isUpload(req) {
  if (!ALLOW_UPLOAD || !["POST", "PUT"].includes(req.method())) return false;
  const url = req.url();
  if (req.method() === "PUT" && /\.(amazonaws\.com|storage\.googleapis\.com|blob\.core\.windows\.net)\//.test(url)) return true;
  let named = url;
  if (/graphql/i.test(url)) {
    try {
      named = [JSON.parse(req.postData() || "")].flat().map((op) => `${op.operationName || ""} ${(op.query || "").slice(0, 200)}`).join(" ");
    } catch {
      return false;
    }
  }
  return /upload|file/i.test(named) && !SENDS.test(named);
}

const blocked = [];
const uploads = [];
await context.route("**/*", (route) => {
  const req = route.request();
  const local = /^http:\/\/(localhost|127\.0\.0\.1)(:|\/)/.test(req.url()) || req.url().startsWith("chrome-extension://");
  if (!local && !["GET", "HEAD", "OPTIONS"].includes(req.method()) && !isGraphqlRead(req)) {
    blocked.push(`${req.method()} ${req.url().slice(0, 120)}`);
    if (isUpload(req)) {
      uploads.push(`${req.method()} ${req.url().slice(0, 120)}`);
      return route.continue();
    }
    return route.abort();
  }
  return route.continue();
});

// Sign the extension in through its popup.
const popup = await context.newPage();
await popup.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
await popup.waitForSelector("#connect:not([hidden])", { timeout: 10000 });
await popup.fill("#api-url", API.replace("//127.0.0.1", "//localhost"));
await popup.click("#connect-form button[type=submit]");
await popup.waitForSelector("#sign-in:not([hidden])", { timeout: 15000 });
await popup.fill("#email", PERSON.email);
await popup.fill("#password", PERSON.password);
await popup.click("#sign-in-form button[type=submit]");
await popup.waitForSelector("#ready:not([hidden])", { timeout: 15000 });

const page = await context.newPage();
// With RECORD the page narrows and the side panel (`popup`) stands beside it,
// as in a real Chrome window; both are recorded and joined side by side.
let recording = null;
let panelRecording = null;
if (process.env.RECORD) {
  await page.setViewportSize({ width: 1020, height: 900 });
  await popup.setViewportSize({ width: 420, height: 900 });
  recording = await screencast(context, page, `${work}/frames`);
  panelRecording = await screencast(context, popup, `${work}/panel-frames`, { t0: recording.t0, maxWidth: 840 });
}
page.on("pageerror", (e) => console.log(`  [pageerror] ${e.message}`));
await page.goto(target, { waitUntil: "domcontentloaded", timeout: 60000 });
await page.waitForTimeout(Number(process.env.WAIT || 6000));

const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({ url }))[0].id, page.url());
await fillAndReview(worker, popup, tabId);
await page.waitForTimeout(2000);

if (process.env.RECORD) {
  // Down the filled form and back, slowly, so the video shows every field.
  await page.mouse.move(600, 500);
  const height = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < height; y += 420) {
    await page.mouse.wheel(0, 420);
    await page.waitForTimeout(900);
  }
  await page.waitForTimeout(1500);
}

const panel = await popup.$eval('.review[data-frame="0"] #jfh-panel-host', (host) => (host.shadowRoot.querySelector(".panel") || host.shadowRoot).textContent.replace(/\s+/g, " ").trim());
console.log(`# panel: ${panel.slice(0, 3000)}`);

// Every visible form field and what it holds now (passwords as a length).
const fields = await page.$$eval("input, textarea, select", (els) =>
  els
    .filter((el) => el.type !== "hidden" && (el.offsetParent || el.type === "file"))
    .map((el) => {
      const label = (el.labels && el.labels[0] && el.labels[0].textContent) || el.getAttribute("aria-label") || el.name || el.id;
      let value = el.type === "file" ? [...el.files].map((f) => f.name).join(",") : el.type === "checkbox" || el.type === "radio" ? (el.checked ? "checked" : "") : el.value;
      if (el.type === "password") value = value ? `(${value.length} chars)` : "";
      return `${el.type || el.tagName.toLowerCase()} | ${String(label).replace(/\s+/g, " ").trim().slice(0, 60)} | ${String(value).slice(0, 60)}`;
    }),
);
console.log(`# fields (${fields.length}):`);
for (const f of fields) console.log(`  ${f}`);
await page.screenshot({ path: process.env.SHOT || "live.png", fullPage: true });
console.log(`# blocked outgoing requests: ${blocked.length}`);
for (const b of blocked) console.log(`  ${b}`);
console.log(`# allowed file uploads (ALLOW_UPLOAD): ${uploads.length}`);
for (const u of uploads) console.log(`  ${u}`);
let recorded = null;
if (recording) {
  const { execFileSync } = await import("node:child_process");
  const left = await recording.stop(`${work}/page.mp4`, { width: 1360, height: 1200 });
  const right = await panelRecording.stop(`${work}/panel.mp4`, { width: 560, height: 1200 });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", left, "-i", right, "-filter_complex",
    "[1:v]drawbox=x=0:y=0:w=2:h=ih:color=0xd9d9e3:t=fill[r];[0:v][r]hstack=inputs=2:shortest=1,format=yuv420p[v]",
    "-map", "[v]", "-c:v", "libx264", "-preset", "medium", "-crf", "16", process.env.RECORD]);
  recorded = process.env.RECORD;
}
await popup.close();
await context.close();
if (recorded) console.log(`# video: ${recorded}`);
