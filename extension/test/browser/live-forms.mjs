import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { testCopy, launch, fillAndReview } from "./harness.mjs";
import { readsOnly } from "./reads-only.mjs";

const require = createRequire(import.meta.url);
const { sampleData } = require("../helpers.js");
const { formUrl } = require("../../src/queue.js");
const [out, ...targets] = process.argv.slice(2);
if (!out || !targets.length || targets.some((t) => !t.startsWith("https://"))) {
  console.error("usage: node test/browser/live-forms.mjs <output folder> https://<job posting> ...");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });

const PDF = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
const api = http.createServer((req, res) => {
  const json = (code, body) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };
  req.resume();
  req.on("end", () => {
    const data = sampleData();
    const at = new URL(req.url, "http://x").pathname;
    if (at === "/autofill/config") return json(200, { service: "workit-autofill", version: 1, web_url: "http://localhost:3000", sign_in: ["password"] });
    if (at === "/autofill/session") return json(200, { access_token: "live", refresh_token: "live", expires_at: Math.floor(Date.now() / 1000) + 3600, email: "sam@example.com" });
    if (at === "/autofill/me") return json(200, data);
    if (at.endsWith("/file")) {
      res.writeHead(200, { "Content-Type": "application/pdf" });
      return res.end(PDF);
    }
    if (at === "/autofill/resumes") {
      const starred = { kind: "uploaded", id: data.resume.id, name: data.resume.filename, starred: true, tailored_here: false, view_url: "http://localhost:3000/" };
      return json(200, { resumes: [starred], picked: starred, job_posting_id: null });
    }
    if (at === "/autofill/ai") return json(200, { writer: "local", local: true, claude: false, drafts_left: 9 });
    return json(404, { detail: "Not Found" });
  });
});
await new Promise((resolve) => api.listen(0, "127.0.0.1", resolve));
const apiUrl = `http://localhost:${api.address().port}`;

const { work, copy } = testCopy(["http://localhost/*", "https://*/*"], { openPanel: true });
const { context, worker, extensionId } = await launch(copy, work);

const blocked = new Set();
await context.addInitScript(() => {
  if (navigator.serviceWorker) navigator.serviceWorker.register = () => Promise.reject(new Error("off in live form runs"));
});
await context.routeWebSocket(/.*/, (ws) => {
  blocked.add(`WEBSOCKET ${ws.url().replace(/\?.*/, "").slice(0, 160)}`);
  ws.close();
});
console.log("# GET requests go out, so whatever a fill types into a search box reaches that site. Every saved value here is made up.");
await context.route("**/*", (route) => {
  const req = route.request();
  if (/^(http:\/\/(localhost|127\.0\.0\.1)[:/]|chrome-extension:)/.test(req.url()) || readsOnly(req)) return route.continue();
  blocked.add(`${req.method()} ${req.url().replace(/\?.*/, "").slice(0, 160)}`);
  if (/^(fetch|xhr)$/.test(req.resourceType())) return route.fulfill({ status: 200, contentType: "application/json", body: "{}" });
  return route.abort();
});

const popup = await context.newPage();
await popup.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
await popup.waitForSelector("#connect:not([hidden])");
await popup.click("#server-settings");
await popup.fill("#api-url", apiUrl);
await popup.click("#connect-form button[type=submit]");
await popup.waitForSelector("#sign-in:not([hidden])");
await popup.fill("#email", "sam@example.com");
await popup.fill("#password", "correct horse");
await popup.click("#sign-in-form button[type=submit]");
await popup.waitForSelector("#ready:not([hidden])", { timeout: 15000 });

function readFrame() {
  const ns = globalThis.__jfh || {};
  const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
  return {
    url: location.href,
    text: clean(document.body && document.body.innerText).slice(0, 400),
    controls: Array.from(document.querySelectorAll("input:not([type=hidden]), select, textarea")).filter((el) => el.offsetParent).length,
    results: (ns.results || []).map((r) => ({
      label: clean(r.d.label || r.d.aria || r.d.placeholder || r.d.name).slice(0, 200), kind: r.d.kind, required: Boolean(r.d.required), key: r.key,
      status: r.status, value: r.value, reason: r.reason, shown: r.d.el ? clean(r.d.el.value).slice(0, 80) : "",
      options: (r.d.options || []).map((o) => clean(o.label)).slice(0, 20),
    })),
  };
}

const DONE = ["filled", "review", "kept"];
async function run(target, n) {
  const row = { n, target };
  const page = await context.newPage();
  try {
    await page.goto(formUrl({ job: { apply_url: target } }), { waitUntil: "domcontentloaded", timeout: 30000 });
    await page.waitForTimeout(Number(process.env.WAIT || 6000));
    if (process.env.OPEN) {
      await page.getByRole("button", { name: process.env.OPEN }).or(page.getByRole("link", { name: process.env.OPEN })).first().click({ timeout: 10000 });
      await page.waitForTimeout(4000);
    }
    row.landed = page.url();
    const tabId = await worker.evaluate(async (url) => (await chrome.tabs.query({})).find((t) => t.url === url)?.id, page.url());
    const started = Date.now();
    await fillAndReview(worker, popup, tabId).catch((err) => (row.error = err.message.split("\n")[0]));
    await page.waitForTimeout(3000);
    row.seconds = Math.round((Date.now() - started) / 1000);
    row.frames = await worker.evaluate(async (id) => (await chrome.scripting.executeScript({ target: { tabId: id, allFrames: true }, func: self.readFrame })).map((r) => r.result).filter(Boolean), tabId);
    await page.screenshot({ path: path.join(out, `${n}.jpg`), type: "jpeg", quality: 50, fullPage: true, timeout: 15000 }).catch(() => {});
  } catch (err) {
    row.error = err.message.split("\n")[0];
  }
  await page.close().catch(() => {});
  const all = (row.frames || []).flatMap((f) => f.results || []);
  fs.writeFileSync(path.join(out, `${n}.json`), JSON.stringify(row, null, 1));
  const missed = all.filter((r) => r.required && !DONE.includes(r.status));
  console.log(`${n} ${new URL(target).host} filled ${all.filter((r) => DONE.includes(r.status)).length}/${all.length}, needs you ${missed.length}, ${row.seconds ?? "-"}s ${row.error || ""}`);
  for (const r of missed) console.log(`    ${r.kind} | ${r.label} | ${r.reason || r.status}`);
}

await worker.evaluate(`globalThis.readFrame = ${readFrame}`);
const queue = targets.map((t, i) => [t, i + 1]);
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) await run(...next);
}));
console.log(`# blocked: ${blocked.size} addresses, nothing was sent to a job site`);
fs.writeFileSync(path.join(out, "blocked.txt"), [...blocked].join("\n"));
await context.close();
api.close();
