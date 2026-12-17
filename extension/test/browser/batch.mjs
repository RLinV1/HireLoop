import fs from "node:fs";
import path from "node:path";
import { testCopy, launch } from "./harness.mjs";
import { Api, seedApplicant, PERSON, ANSWERS } from "./stack.mjs";

const [jobsFile, out] = process.argv.slice(2);
if (!jobsFile || !out) {
  console.error("usage: node test/browser/batch.mjs <jobs.json> <output folder>");
  process.exit(2);
}
fs.mkdirSync(out, { recursive: true });
const jobs = JSON.parse(fs.readFileSync(jobsFile, "utf8"));
const API = process.env.HIRELOOP_API || "http://127.0.0.1:8000";

const PERSONAS = {
  citizen: {},
  student: {
    work_authorized_us: "yes", needs_sponsorship: "yes", work_authorization_status: "f1_student", gender: "male", hispanic_latino: "no", race: "asian",
    disability_status: "no", willing_to_relocate: "no", pronouns: "he_him",
  },
  canadian: {
    work_authorized_us: "no", needs_sponsorship: "yes", work_authorization_status: "other_visa", gender: "declined", hispanic_latino: "declined", race: "declined",
    veteran_status: "declined",
  },
};
Object.assign(ANSWERS, { how_heard: "LinkedIn" }, PERSONAS[process.env.PERSONA || "citizen"]);

const api = new Api(API);
PERSON.email = `jordan.rivera.${Date.now()}@example.com`;
const { id: applicant } = await seedApplicant(api);

const { work, copy } = testCopy(["http://localhost/*", "https://*/*"], { openPanel: true });
const { context, worker, extensionId } = await launch(copy, work);

function readsOnly(req) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method())) return true;
  if (req.method() !== "POST" || !/graphql/i.test(req.url())) return false;
  try {
    return [JSON.parse(req.postData() || "")].flat().every((op) => typeof op.query === "string" && /^\s*(query\b|\{)/.test(op.query));
  } catch {
    return false;
  }
}
const blocked = [];
await context.route("**/*", (route) => {
  const req = route.request();
  if (/^(http:\/\/(localhost|127\.0\.0\.1)[:/]|chrome-extension:)/.test(req.url()) || readsOnly(req)) return route.continue();
  blocked.push(`${req.method()} ${req.url().slice(0, 160)}`);
  return route.abort();
});

const popup = await context.newPage();
await popup.goto(`chrome-extension://${extensionId}/src/popup/popup.html`);
await popup.waitForSelector("#connect:not([hidden])");
await popup.fill("#api-url", API.replace("//127.0.0.1", "//localhost"));
await popup.click("#connect-form button[type=submit]");
await popup.waitForSelector("#sign-in:not([hidden])");
await popup.fill("#email", PERSON.email);
await popup.fill("#password", PERSON.password);
await popup.click("#sign-in-form button[type=submit]");
await popup.waitForSelector("#ready:not([hidden])", { timeout: 15000 });

function readFrame() {
  const ns = globalThis.__jfh || {};
  const clean = (s) => String(s || "").replace(/\s+/g, " ").trim();
  const holds = (d) => {
    if (d.kind === "file") return Array.from(d.el.files || []).map((f) => f.name).join(", ");
    if (d.options && d.options.length && d.kind !== "select") {
      return d.options.filter((o) => o.el && (o.el.checked || o.el.getAttribute("aria-checked") === "true" || o.el.getAttribute("aria-pressed") === "true")).map((o) => o.label).join("; ");
    }
    if (d.kind === "select") return clean(d.el.selectedOptions[0] && d.el.selectedOptions[0].textContent);
    if (d.kind === "checkbox") return d.el.checked ? "checked" : "";
    if (d.el.value) return clean(d.el.value);
    let box = d.kind === "combobox" ? d.el.parentElement : null;
    for (let i = 0; box && i < 5; i++, box = box.parentElement) {
      const picked = box.querySelector("[class*='single-value'], [class*='singleValue'], [class*='multi-value'], [class*='multiValue']");
      if (picked) return clean(picked.textContent);
    }
    return clean(d.el.textContent).slice(0, 120);
  };
  return {
    url: location.href, title: document.title, text: clean(document.body && document.body.innerText).slice(0, 600),
    ran: Boolean(ns.results),
    results: (ns.results || []).map((r) => ({
      label: clean(r.d.label || r.d.aria || r.d.placeholder || r.d.name).slice(0, 400), kind: r.d.kind, required: Boolean(r.d.required), key: r.key,
      status: r.status, value: r.value, reason: r.reason, holds: r.d.el ? holds(r.d) : "", attached: Boolean(r.d.el && r.d.el.isConnected),
      options: (r.d.options || []).map((o) => clean(o.label)).slice(0, 30),
    })),
    unseen: ns.scan ? ns.scan.scan(document).filter((d) => !(ns.results || []).some((r) => r.d.el === d.el)).map((d) => ({ label: clean(d.label || d.aria || d.name).slice(0, 200), kind: d.kind, required: d.required })) : [],
    controls: Array.from(document.querySelectorAll("input:not([type=hidden]), select, textarea")).filter((el) => el.offsetParent).length,
  };
}

await worker.evaluate(`globalThis.readFrame = ${readFrame}`);

const rows = [];
for (let at = 0; at < jobs.length; at += 5) {
  const group = jobs.slice(at, at + 5);
  for (const j of group) {
    j.n = jobs.indexOf(j) + 1;
    await api.call(`/applicants/${applicant}/applications`, { method: "POST", body: { job_id: j.id } }).catch((err) => (j.error = err.message));
  }
  const picked = group.filter((j) => !j.error);
  const started = Date.now();
  const reply = picked.length ? await worker.evaluate((ids) => queue.open({ jobIds: ids }).catch((e) => ({ error: e.message })), picked.map((j) => j.id)) : {};
  if (reply.error) console.log(`# open: ${reply.error}`);
  let tabs = {};
  while (Date.now() - started < 150000) {
    await new Promise((r) => setTimeout(r, 1500));
    tabs = await worker.evaluate(async () => (await chrome.storage.session.get("queueTabs")).queueTabs || {});
    for (const t of Object.values(tabs)) {
      const j = picked.find((p) => p.id === t.jobId);
      if (j && t.state !== "filling" && !j.seconds) j.seconds = Math.round((Date.now() - started) / 1000);
    }
    if (!Object.values(tabs).some((t) => t.state === "filling")) break;
  }
  await new Promise((r) => setTimeout(r, 6000));
  for (let i = 0; i < 20; i++) {
    const busy = await worker.evaluate(async (ids) => {
      const read = await Promise.all(ids.map((tabId) => chrome.scripting.executeScript({ target: { tabId, allFrames: true }, func: () => Boolean(globalThis.__jfh && globalThis.__jfh.running) }).catch(() => [])));
      return read.flat().some((f) => f.result);
    }, Object.keys(tabs).map(Number));
    if (!busy) break;
    await new Promise((r) => setTimeout(r, 2000));
  }
  tabs = await worker.evaluate(async () => (await chrome.storage.session.get("queueTabs")).queueTabs || {});
  for (const j of group) {
    const [tabId, tab] = Object.entries(tabs).find(([, t]) => t.jobId === j.id) || [];
    const row = { n: j.n, id: j.id, system: j.system, state: tab ? tab.state : "none", url: tab && tab.url, seconds: j.seconds, error: j.error };
    if (tabId) {
      const frames = await worker.evaluate(async (tab) => {
        const read = await chrome.scripting.executeScript({ target: { tabId: tab, allFrames: true }, func: readFrame });
        return read.map((r) => r.result).filter(Boolean);
      }, Number(tabId)).catch((err) => [{ error: err.message }]);
      row.landed = frames[0] && frames[0].url;
      const all = frames.flatMap((f) => f.results || []);
      row.total = all.length;
      row.filled = all.filter((r) => r.status === "filled" || r.status === "review" || r.status === "kept").length;
      row.blank = all.filter((r) => r.required && !["filled", "review", "kept"].includes(r.status)).map((r) => `${r.label} [${r.status}/${r.key}] ${r.reason || ""}`);
      row.lost = all.filter((r) => ["filled", "review"].includes(r.status) && r.value && r.value !== "Left unchecked" && !r.holds).map((r) => `${r.label} = ${r.value}${r.attached ? "" : " (element gone)"}`);
      fs.writeFileSync(path.join(out, `${j.n}-${j.system}.json`), JSON.stringify({ ...row, frames }, null, 1));
      const page = context.pages().find((p) => p.url() === row.landed);
      if (page) await page.screenshot({ path: path.join(out, `${j.n}-${j.system}.jpg`), type: "jpeg", quality: 50, fullPage: true, timeout: 15000 }).catch(() => {});
    }
    rows.push(row);
    console.log(`${row.n} ${row.system} ${row.state} ${row.filled ?? "-"}/${row.total ?? "-"} blank:${row.blank ? row.blank.length : "-"} lost:${row.lost ? row.lost.length : "-"} ${row.seconds ?? "-"}s ${row.error || row.landed || ""}`);
    if (tabId) await worker.evaluate((jobId) => queue.close(jobId), j.id);
  }
  fs.writeFileSync(path.join(out, "summary.json"), JSON.stringify(rows, null, 1));
}
fs.writeFileSync(path.join(out, "blocked.txt"), [...new Set(blocked.map((b) => b.replace(/\?.*/, "")))].join("\n"));
await context.close();
