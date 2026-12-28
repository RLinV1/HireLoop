import fs from "node:fs";
import path from "node:path";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { testCopy } from "../harness.mjs";

const OUT = path.resolve(process.argv[2] || "film-out/shots");
const PART = process.argv[3];
const API = "http://127.0.0.1:18990";
const WEB = "http://localhost:18991";
const PAGE = { width: 1440, height: 900 };
const FORM = { width: 1020, height: 1377 };
const SCALE = 4;
const LEAN = { form: 2, ats: 3, jobs: 3, pick: 3 };
fs.mkdirSync(OUT, { recursive: true });

const story = JSON.parse(fs.readFileSync(new URL("./story.json", import.meta.url), "utf8"));
const post = async (route, body) => (await fetch(API + route, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })).json();
const { work, copy } = testCopy(["http://localhost/*", "http://127.0.0.1/*", "https://*/*"]);
const context = await chromium.launchPersistentContext(path.join(work, "profile"), {
  executablePath: process.env.CHROME_PATH,
  headless: true,
  viewport: PAGE,
  deviceScaleFactor: SCALE,
  args: [`--disable-extensions-except=${copy}`, `--load-extension=${copy}`, "--force-color-profile=srgb"],
});
await context.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort());
let [worker] = context.serviceWorkers();
if (!worker) worker = await context.waitForEvent("serviceworker");

const list = path.join(OUT, "shots.json");
const saved = PART && fs.existsSync(list) ? JSON.parse(fs.readFileSync(list, "utf8")) : {};
async function grab(page, [x, y, width, height], scale) {
  const cdp = await context.newCDPSession(page);
  const { data } = await cdp.send("Page.captureScreenshot", { format: "png", clip: { x, y, width, height, scale } });
  await cdp.detach();
  return Buffer.from(data, "base64");
}
async function shot(page, name, rects = {}, { fullPage = false, scale = LEAN[name.replace(/-.*/, "")] ?? SCALE } = {}) {
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const found = {};
  for (const [key, locator] of Object.entries(rects)) {
    const box = await locator.first().boundingBox({ timeout: 8000 });
    assert.ok(box, `${name}: nothing to measure for ${key}`);
    found[key] = [box.x, box.y, box.width, box.height].map((n) => Math.round(n * 100) / 100);
  }
  const file = path.join(OUT, `${name}.png`);
  const size = fullPage ? await page.evaluate(() => ({ width: innerWidth, height: document.documentElement.scrollHeight })) : page.viewportSize();
  assert.equal(await page.evaluate(() => innerWidth), size.width, `${name}: the page is not at its own width`);
  const png = await grab(page, [0, 0, size.width, size.height], scale);
  fs.writeFileSync(file, png);
  assert.equal(png.readUInt32BE(16), size.width * scale, `${name}: the screenshot is not ${scale}x`);
  saved[name] = { ...size, rects: found };
  fs.writeFileSync(list, JSON.stringify(saved, null, 2));
  console.log(`# ${name} ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`);
}
async function close(page, name, area, scale = 8) {
  const png = await grab(page, area, scale);
  assert.equal(png.readUInt32BE(16), area[2] * scale, `${name}: the close-up is not ${scale}x`);
  fs.writeFileSync(path.join(OUT, `${name}-close.png`), png);
  saved[name].close = area;
  fs.writeFileSync(list, JSON.stringify(saved, null, 2));
}
const settle = async (page) => {
  await page.waitForLoadState("networkidle").catch(() => {});
  await page.waitForTimeout(900);
};
const go = async (page, route) => {
  await page.goto(WEB + route);
  await settle(page);
  await page.mouse.move(1435, 895);
};
const button = (page, name) => page.getByRole("button", { name }).or(page.getByRole("link", { name }));

const stage = await post("/film/state", { tailored: true });
await fetch(`${API}/applicants/me/built-resumes/${stage.resume}/render`);
await fetch(`${API}/applicants/me/built-resumes/${stage.base_resume}/render`);
await post("/film/state", { tailored: false, stages: {} });
const session = await (await fetch(`${API}/film/session`)).json();
await context.addCookies([{ name: "sb-127-auth-token", value: `base64-${Buffer.from(JSON.stringify(session)).toString("base64url")}`, domain: "localhost", path: "/" }]);

const empty = await context.newPage();
await empty.setViewportSize(FORM);
for (const n of [1, 2, 3, 4]) {
  await empty.goto(`${API}/x/apply?job=${n}`);
  await shot(empty, `form-${n}-empty`);
  if (n === 1) await close(empty, "form-1-empty", [150, 280, 720, 1050], 6);
}
await empty.close();

const popup = await context.newPage();
await popup.setViewportSize({ width: 420, height: 900 });
await popup.goto(`chrome-extension://${new URL(worker.url()).host}/src/popup/popup.html`);
await popup.waitForSelector("#connect:not([hidden])");
await popup.click("#server-settings");
await popup.fill("#api-url", API.replace("127.0.0.1", "localhost"));
await popup.click("#connect-form button[type=submit]");
await popup.waitForSelector("#sign-in:not([hidden])");
await popup.fill("#email", story.person.email);
await popup.fill("#password", "stand-in");
await popup.click("#sign-in-form button[type=submit]");
await popup.waitForSelector("#ready:not([hidden])");

await popup.evaluate(() => chrome.storage.local.set({ answerOnFill: false }));

const page = await context.newPage();
page.setDefaultTimeout(30000);
if (!PART) {
  await page.setViewportSize({ width: 1440, height: 2200 });
  await go(page, "/jobs");
  const cards = page.locator("article, li").filter({ has: page.locator('a[href*="/jobs/"]') });
  console.log(`# ${await cards.count()} job cards`);
  const card = (n) => cards.filter({ hasText: story.jobs[n - 1].title }).filter({ hasText: story.jobs[n - 1].company }).last();
  await shot(page, "jobs", Object.fromEntries([1, 2, 3, 4].map((n) => [`card${n}`, card(n)])));
  await close(page, "jobs", saved.jobs.rects.card1);
  const fonts = await page.evaluate(() => [...document.styleSheets].flatMap((sheet) => [...sheet.cssRules])
    .filter((rule) => rule instanceof CSSFontFaceRule && /U\+0(-|0-|000-)/i.test(rule.style.unicodeRange || rule.cssText))
    .map((rule) => ({ family: rule.style.fontFamily, url: new URL(rule.cssText.match(/url\("?([^")]+)/)[1], rule.parentStyleSheet.href).href })));
  for (const [name, match] of [["inter", /inter/i], ["mono", /geist mono/i]]) {
    const font = fonts.find((f) => match.test(f.family));
    assert.ok(font, `the web app no longer loads ${name}: ${JSON.stringify(fonts)}`);
    fs.writeFileSync(path.join(OUT, `${name}.woff2`), Buffer.from(await (await fetch(font.url)).arrayBuffer()));
  }

  await page.setViewportSize(PAGE);
  await go(page, `/jobs/${stage.target}`);
  await button(page, "Tailor My Resume").first().click();
  await page.waitForURL(/\/tailor/);
  await settle(page);
  await shot(page, "pick", { next: page.getByRole("button", { name: "Next" }) });
  await page.getByRole("button", { name: "Next" }).click();
  await page.waitForSelector("text=/Keyword Match/");
  await settle(page);
  const chip = (name) => page.getByRole("checkbox", { name, exact: true }).or(page.getByRole("button", { name, exact: true })).or(page.locator("label", { hasText: name }));
  await shot(page, "keywords-0", { run: page.getByRole("button", { name: "Tailor Resume" }), ...Object.fromEntries(story.picked.map((k) => [k, chip(k)])) });
  for (const name of story.picked) {
    await chip(name).first().click();
    await page.mouse.move(1435, 895);
    await page.waitForTimeout(300);
  }
  await shot(page, "keywords-5");
  await page.getByRole("button", { name: "Tailor Resume" }).click();
  await page.waitForTimeout(700);
  await shot(page, "running");
  await page.waitForURL(/resumeId=/, { timeout: 60000 });
  await settle(page);
  await page.waitForTimeout(2500);
  await shot(page, "review");
  await close(page, "review", [70, 170, 1330, 710], 6);

  await page.setViewportSize({ width: 1440, height: 1900 });
  for (const [name, id] of [["ats-before", stage.base_resume], ["ats-after", stage.resume]]) {
    await go(page, `/jobs/${stage.target}?tab=ats`);
    const select = page.locator("select:visible").first();
    await select.selectOption({ value: `built:${id}` }).catch(async () => select.selectOption({ index: name === "ats-before" ? 0 : 1 }));
    await page.getByRole("button", { name: "Check ATS Score" }).click();
    await page.waitForSelector("text=/Keyword Match/");
    await page.waitForTimeout(1200);
    await shot(page, name, { panel: page.locator("section, div").filter({ has: page.locator("text=ATS Score") }).filter({ hasText: "Keyword Match" }).last() });
  }
}
if (PART !== "track") {
  await page.setViewportSize(PAGE);
  await post("/film/state", { tailored: true, stages: { 1: "queued" } });
  await go(page, "/auto-apply");
  const row = (n) => page.getByRole("row").filter({ hasText: story.jobs[n - 1].title }).filter({ hasText: story.jobs[n - 1].company });
  for (const n of [1, 2, 3, 4]) await row(n).getByRole("checkbox").click();
  await page.mouse.move(1435, 895);
  const start = page.getByRole("button", { name: /^Auto Apply/ }).last();
  await shot(page, "queue-picked", { start, row1: row(1), row4: row(4) });
  await start.click();

  const forms = {};
  for (const n of [1, 2, 3, 4]) {
    for (let i = 0; i < 80 && !forms[n]; i += 1) {
      forms[n] = context.pages().find((p) => p.url().endsWith(`/apply?job=${n}`));
      if (!forms[n]) await page.waitForTimeout(250);
    }
    assert.ok(forms[n], `no tab opened for job ${n}`);
  }
  await shot(page, "queue-running");
  const FIELDS = ["first_name", "last_name", "email", "phone", "resume", "linkedin", "github", "school", "auth", "sponsor", "why"];
  const values = {};
  for (const n of [1, 2, 3, 4]) {
    const form = forms[n];
    await form.setViewportSize(FORM);
    await form.waitForFunction(() => document.getElementById("sponsor").value && document.getElementById("resume").files.length, null, { timeout: 60000 });
    await form.waitForTimeout(1200);
    await form.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
    values[n] = await form.evaluate((ids) => Object.fromEntries(ids.map((id) => [id, document.getElementById(id).value])), FIELDS);
    await shot(form, `form-${n}-filled`, { ...Object.fromEntries(FIELDS.map((id) => [id, form.locator(`#${id}`)])), submit: form.locator("button[type=submit]") });
    if (n === 1) await close(form, "form-1-filled", [150, 280, 720, 1050], 6);
  }
  assert.equal(values[1].email, story.person.email);
  assert.equal(values[1].why, "", "nothing is drafted before the press");
  const main = forms[1];
  await main.bringToFront();
  await main.setViewportSize({ ...FORM, width: FORM.width - 1 });
  await main.setViewportSize(FORM);
  if ((await popup.textContent("#settings")).trim() === "Back to review") await popup.click("#settings");
  await main.waitForTimeout(1500);
  await shot(popup, "panel", {}, { fullPage: true });
  await shot(main, "form-1-button", { why: main.locator("#why") });
  await close(main, "form-1-button", [150, 280, 720, 1050], 6);
  const why = await main.locator("#why").boundingBox();
  await main.mouse.click(why.x + why.width - 20, why.y + 19);
  await main.waitForFunction(() => document.getElementById("why").value.length > 40, null, { timeout: 30000 });
  await main.waitForTimeout(1200);
  await main.evaluate(() => { document.activeElement?.blur(); scrollTo(0, 0); });
  await main.mouse.move(5, 5);
  await shot(main, "form-1-drafted", { why: main.locator("#why"), submit: main.locator("button[type=submit]") });
  await close(main, "form-1-drafted", [150, 280, 720, 1050], 6);
  assert.equal(await main.locator("#done").isVisible(), false, "the extension never submits");
  await main.locator("button[type=submit]").click();
  await main.waitForTimeout(1200);
  await shot(main, "form-1-done", {}, { scale: 3 });
  await page.bringToFront();
  await page.waitForTimeout(1500);
}
await page.setViewportSize({ width: 1440, height: 1000 });
for (const [name, stages] of [["track-0", { 1: "queued" }], ["track-1", { 1: "applied" }], ["track-2", { 1: "interviewing" }], ["track-3", { 1: "offer" }]]) {
  await post("/film/state", { tailored: true, stages });
  await go(page, "/applications?view=board");
  await page.getByText("Software Engineer, New Grad", { exact: true }).first().evaluate((node) => {
    while (node.offsetWidth < 200 || node.offsetHeight < 120) node = node.parentElement;
    node.dataset.film = "card";
  });
  const mine = page.locator("[data-film=card]");
  await shot(page, name, { card: mine });
}
await context.close();
