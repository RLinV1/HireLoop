// A real Workday check, for your own computer: opens a Chromium window with
// the extension loaded and signed in to your running HireLoop, at a Workday
// posting you choose. You do everything a person does: sign in or create the
// account (the extension types the email and password, you tick the terms,
// pass any CAPTCHA and press Create Account), choose Apply Manually, press
// Save and Continue on each step. This script never clicks, types or
// presses anything on the job site. It starts the fill when an application
// step or account page appears, the extension fills each next step by
// itself, and for every step it saves:
//   <OUT>/<n>-<step>.png    a full-page screenshot
//   <OUT>/<n>-<step>.json   the step's fields: kind, ids, automation ids,
//                           label, whether the helper filled it and how;
//                           never what a field holds
//   <OUT>/report.txt        one line per field, all steps
// Send report.txt and the .json files back to improve the Workday fill.
// Do NOT press Submit on the Review step unless you mean to apply.
//
//   docker compose -f selfhost/docker-compose.yml up -d --wait
//   npm run test:workday-live -- https://<company>.wd5.myworkdayjobs.com/<site>/job/<...>
//
// Settings (environment):
//   CHROME_PATH       Chromium or Chrome for Testing (branded Chrome won't
//                     load an unpacked extension from the command line).
//                     Unset: the Chromium `npx playwright-core install
//                     chromium` downloads.
//   HIRELOOP_API      your API (default http://localhost:8000)
//   HIRELOOP_EMAIL / HIRELOOP_PASSWORD
//                     your HireLoop sign-in; unset, sign in in the popup tab
//   OUT               where the reports go (default ./workday-live-<time>)
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";
import { testCopy } from "./harness.mjs";

const target = process.argv[2];
if (!target || !/^https:\/\/[^/]+\.(myworkdayjobs|myworkdaysite|myworkday)\.com\//.test(target)) {
  console.error("usage: npm run test:workday-live -- https://<company>.wd5.myworkdayjobs.com/<site>/job/<...>");
  process.exit(2);
}
const API = process.env.HIRELOOP_API || "http://localhost:8000";
const OUT = path.resolve(process.env.OUT || `workday-live-${new Date().toISOString().replace(/[:.]/g, "-")}`);
fs.mkdirSync(OUT, { recursive: true });
const jobHost = new URL(target).host;

const { work, copy } = testCopy(["http://localhost/*", "http://127.0.0.1/*", `https://${jobHost}/*`], { openPanel: true });
const context = await chromium.launchPersistentContext(path.join(work, "profile"), {
  executablePath: process.env.CHROME_PATH || undefined,
  headless: false,
  viewport: null,
  args: [`--disable-extensions-except=${copy}`, `--load-extension=${copy}`],
});
let [worker] = context.serviceWorkers();
if (!worker) worker = await context.waitForEvent("serviceworker", { timeout: 15000 });
const extensionId = new URL(worker.url()).host;

// Sign the extension in to your HireLoop.
const popup = await context.newPage();
await popup.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
await popup.waitForSelector("#connect:not([hidden])", { timeout: 10000 });
await popup.click("#server-settings");
await popup.fill("#api-url", API);
await popup.click("#connect-form button[type=submit]");
await popup.waitForSelector("#sign-in:not([hidden])", { timeout: 15000 });
if (process.env.HIRELOOP_EMAIL && process.env.HIRELOOP_PASSWORD) {
  await popup.fill("#email", process.env.HIRELOOP_EMAIL);
  await popup.fill("#password", process.env.HIRELOOP_PASSWORD);
  await popup.click("#sign-in-form button[type=submit]");
} else {
  console.log("# Sign in to HireLoop in the extension tab that just opened.");
}
await popup.waitForSelector("#ready:not([hidden])", { timeout: 300000 });
console.log("# signed in");

const page = await context.newPage();
page.on("pageerror", (e) => console.log(`  [page error] ${e.message.slice(0, 200)}`));
await page.goto(target, { waitUntil: "domcontentloaded", timeout: 60000 });
console.log("# Now apply as you would: Apply, then Apply Manually, sign in or create the account.");
console.log("# The fill starts by itself on each account page and application step. Press Ctrl+C when done.");

// What a step's fields look like: attributes and the helper's marks, never values.
function shapeOfPage() {
  const clean = (s) => String(s || "").replace(/\s+/g, " ").trim().slice(0, 120);
  const label = (el) => {
    const by = (el.getAttribute("aria-labelledby") || "").split(/\s+/).map((id) => document.getElementById(id)).filter((n) => n && n !== el).map((n) => n.textContent).join(" ");
    return clean(by || (el.labels && el.labels[0] && el.labels[0].textContent) || el.getAttribute("aria-label") || "");
  };
  const autos = (el) => {
    const out = [];
    for (let n = el, i = 0; n && i < 6; n = n.parentElement, i++) if (n.getAttribute && n.getAttribute("data-automation-id")) out.push(n.getAttribute("data-automation-id"));
    return out;
  };
  const els = Array.from(document.querySelectorAll("input, textarea, select, button, [role=combobox], [role=spinbutton], [role=listbox], [role=option], [data-automation-id]"))
    .filter((el) => !el.closest("#jfh-panel-host"));
  return {
    url: location.origin + location.pathname,
    step: clean((document.querySelector("[data-automation-id='progressBarActiveStep'], [data-automation-id='pageHeader']") || {}).textContent),
    fields: els.filter((el) => /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(el.tagName) || el.getAttribute("role")).map((el) => ({
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute("type") || "",
      role: el.getAttribute("role") || "",
      id: el.id,
      name: el.getAttribute("name") || "",
      automation: autos(el),
      haspopup: el.getAttribute("aria-haspopup") || "",
      label: label(el),
      text: el.tagName === "BUTTON" ? clean(el.textContent) : "",
      shown: Boolean(el.offsetParent) || el.type === "file",
      hasValue: el.tagName === "BUTTON" ? undefined : Boolean(el.value || el.checked),
      mark: (el.closest("[data-jfh]") || el).getAttribute("data-jfh") || "",
    })),
    automationIds: Array.from(new Set(Array.from(document.querySelectorAll("[data-automation-id]")).map((n) => n.getAttribute("data-automation-id")))).sort(),
  };
}

const report = fs.createWriteStream(path.join(OUT, "report.txt"), { flags: "a" });
let lastKey = "";
let count = 0;

async function tick() {
  if (page.isClosed()) return;
  const state = await page.evaluate(() => ({
    apply: Boolean(document.querySelector("[data-automation-id='applyFlowPage'], [data-automation-id='pageFooterNextButton'], [data-automation-id='bottom-navigation-next-button']")),
    account: Boolean(document.querySelector("input[type=password]")),
    step: ((document.querySelector("[data-automation-id='progressBarActiveStep'], [data-automation-id='pageHeader']") || {}).textContent || "").replace(/\s+/g, " ").trim(),
    loading: Boolean(document.querySelector("[data-automation-id='loadingSpinner']")),
  })).catch(() => null);
  if (!state || state.loading || (!state.apply && !state.account)) return;
  const key = `${page.url().split("?")[0]}|${state.step}|${state.account}`;
  if (key === lastKey) return;
  // The first application step or an account page: start the fill. Later
  // steps fill themselves (the extension follows Workday's steps); a page
  // load (a new step's URL) needs a fresh start.
  const review = popup.locator('.review:not([hidden]) #jfh-panel-host');
  if (!(await review.count())) {
    // A Workday URL with a query or fragment doesn't match chrome.tabs.query's
    // url pattern ("reading 'id'" on a live run, 2026-12-11): find the tab by prefix.
    const tabId = await worker.evaluate(async (url) => {
      const tabs = await chrome.tabs.query({});
      const tab = tabs.find((t) => t.url === url) || tabs.find((t) => t.url && t.url.split(/[?#]/)[0] === url.split(/[?#]/)[0]);
      return tab ? tab.id : null;
    }, page.url());
    if (tabId == null) return;
    await worker.evaluate((id) => self.inject(id), tabId);
  }
  await review.waitFor({ state: "attached", timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(5000);
  lastKey = key;
  count++;
  const name = `${String(count).padStart(2, "0")}-${(state.step || (state.account ? "account" : "page")).replace(/[^\w]+/g, "-").slice(0, 40)}`;
  const shape = await page.evaluate(shapeOfPage);
  shape.panel = await review.evaluate( (h) => (h.shadowRoot.querySelector(".panel") || h.shadowRoot).textContent.replace(/\s+/g, " ").trim().slice(0, 4000)).catch(() => "");
  fs.writeFileSync(path.join(OUT, `${name}.json`), JSON.stringify(shape, null, 2));
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage: true }).catch(() => {});
  report.write(`\n== ${name} (${shape.url})\n`);
  for (const f of shape.fields.filter((x) => x.shown && x.tag !== "button" && x.role !== "option")) {
    report.write(`${(f.mark || "-").padEnd(8)} ${f.tag}${f.type ? ":" + f.type : ""}${f.role ? "[" + f.role + "]" : ""} | ${f.label || f.id} | ${f.id} | ${f.automation.slice(0, 2).join(" < ")}\n`);
  }
  console.log(`# saved ${name}: ${shape.fields.filter((f) => f.mark === "filled").length} filled, ${shape.fields.filter((f) => f.mark === "needs").length} need you`);
}

const timer = setInterval(() => tick().catch((e) => console.log(`  [check] ${e.message.slice(0, 200)}`)), 2000);
const stop = async () => {
  clearInterval(timer);
  report.end();
  console.log(`# reports in ${OUT}`);
  await context.close().catch(() => {});
  process.exit(0);
};
process.on("SIGINT", stop);
page.on("close", stop);
