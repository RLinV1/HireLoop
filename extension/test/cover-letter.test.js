"use strict";

// Cover letters: a saved letter fills a cover letter box or attaches to a
// file field; with none saved the panel offers to write one. Network calls
// are mocked (the service worker's fetch, and the content script's ask).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { JSDOM } = require("jsdom");
const { load, sampleData } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const { fillAll, fillPage, letterFile, describeLetter, applyLetter } = require("../src/content/fill.js");
const { buildFacts } = require("../src/content/profile.js");
const panel = require("../src/content/panel.js");

const quick = { wait: () => Promise.resolve() };
const LETTER = { id: "11111111-1111-4111-8111-111111111111", name: "Initech letter", status: "ready", text: "Dear Initech,\nI build payments.", is_default: false };
const statusOf = (rs) => Object.fromEntries(rs.map((r) => [r.d.label, r]));

function formPage() {
  const dom = new JSDOM(`<!doctype html><body><form>
    <label for="cl">Cover letter</label><textarea id="cl"></textarea>
    <label for="clf">Cover Letter (file)</label><input id="clf" type="file">
  </form></body>`, { url: "https://jobs.example.test/apply", pretendToBeVisual: true });
  globalThis.CSS = dom.window.CSS && dom.window.CSS.escape ? dom.window.CSS : { escape: (s) => String(s) };
  return dom;
}

test("a saved letter fills the text box and marks which letter it was", async () => {
  const doc = formPage().window.document;
  const results = await fillAll(scan(doc).filter((d) => d.kind === "textarea"), buildFacts(sampleData()), {
    ...quick, getCoverLetter: async () => ({ letter: LETTER, match: "job" }),
  });
  const r = results[0];
  assert.equal(r.status, "review");
  assert.equal(doc.getElementById("cl").value, LETTER.text);
  assert.match(r.value, /Initech letter \(job-specific\)/);
});

test("the default letter is named as the default", () => {
  assert.match(describeLetter(LETTER, "default"), /your default letter/);
  assert.match(describeLetter(LETTER, "latest"), /your latest letter/);
});

test("no saved letter: the text box stays a question, the file field asks for the panel", async () => {
  const doc = formPage().window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { ...quick, getCoverLetter: async () => null });
  const by = results.filter((r) => r.coverLetter);
  assert.equal(by.length, 2);
  assert.equal(doc.getElementById("cl").value, "");
  assert.ok(by.some((r) => r.status === "question"));
  assert.ok(by.every((r) => r.status !== "filled" && r.status !== "review"));
});

test("a box that already has text is left alone", async () => {
  const doc = formPage().window.document;
  doc.getElementById("cl").value = "My own letter";
  let asked = false;
  const results = await fillAll(scan(doc).filter((d) => d.kind === "textarea"), buildFacts(sampleData()), {
    ...quick, getCoverLetter: async () => { asked = true; return { letter: LETTER, match: "job" }; },
  });
  assert.equal(results[0].status, "kept");
  assert.equal(doc.getElementById("cl").value, "My own letter");
  assert.equal(asked, false);
});

test("a file field gets the letter's file, and a failed attach is a 'needs'", async () => {
  const doc = formPage().window.document;
  const dom = doc.defaultView;
  const file = { name: "Initech letter.pdf", type: "application/pdf", bytes: new Uint8Array([37, 80, 68, 70]) };
  const d = scan(doc).find((x) => x.kind === "file");
  // jsdom has no DataTransfer; give the window the small piece setFile needs.
  dom.DataTransfer = class { constructor() { this.items = { add: (f) => { this.files = [f]; } }; this.files = []; } };
  Object.defineProperty(dom.HTMLInputElement.prototype, "files", { configurable: true, get() { return this._f || []; }, set(v) { this._f = v; } });
  const ok = await applyLetter(d, "cover_letter_file", { letter: LETTER, match: "default" }, { getCoverLetterFile: async () => file });
  assert.equal(ok.status, "filled");
  assert.match(ok.reason, /your default letter/);
  assert.equal(doc.getElementById("clf").files[0].name, "Initech letter.pdf");
  const none = await applyLetter(d, "cover_letter_file", { letter: LETTER, match: "job" }, { getCoverLetterFile: async () => null });
  assert.equal(none.status, "needs");
});

test("the letter file is tried as pdf, then docx, then txt", async () => {
  const calls = [];
  const ask = async (m) => {
    calls.push(m.format);
    if (m.format === "txt") return { ok: true, data: { type: "text/plain", base64: "SGk=" } };
    return { ok: false, status: m.format === "pdf" ? 501 : 404, error: "no" };
  };
  const f = await letterFile({ ...LETTER, name: 'A/B: "letter"' }, ask, (b) => Buffer.from(b, "base64"));
  assert.deepEqual(calls, ["pdf", "docx", "txt"]);
  assert.equal(f.name, "A B letter.txt");
  assert.equal(f.type, "text/plain");
  assert.equal(Buffer.from(f.bytes).toString(), "Hi");
});

test("a sign-in or network failure stops the format search", async () => {
  const calls = [];
  const ask = async (m) => { calls.push(m.format); return { ok: false, status: 0, error: "down" }; };
  assert.equal(await letterFile(LETTER, ask, () => null), null);
  assert.deepEqual(calls, ["pdf"]);
});

test("with no letter saved the panel offers Write a cover letter; a local letter is used at once", async () => {
  const doc = formPage().window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { ...quick, getCoverLetter: async () => null });
  let used = null;
  const shadow = panel.render(doc, {
    results, job: { company: "Initech", title: "Intern" },
    onWriteLetter: async () => LETTER,
    onLetterLookup: async () => null,
    onUseLetter: async (l) => { used = l; return "Added it."; },
  });
  const button = (t) => Array.from(shadow.querySelectorAll("button")).find((b) => b.textContent === t);
  assert.match(shadow.textContent, /No cover letter is saved for this job/);
  button("Write a cover letter").click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(used.id, LETTER.id);
  assert.match(shadow.textContent, /Added it\./);
  panel.remove(doc);
});

test("a Claude letter waits, polls until it is saved, then waits for the applicant to use it", async () => {
  const doc = formPage().window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { ...quick, getCoverLetter: async () => null });
  let looks = 0;
  let used = null;
  const ready = { letter: { ...LETTER, id: "p1" }, match: "job" };
  const shadow = panel.render(doc, {
    results, letterPollMs: 5,
    onWriteLetter: async () => ({ id: "p1", status: "pending" }),
    onLetterLookup: async () => (++looks < 3 ? null : ready),
    onUseLetter: async (l) => { used = l; return "Added it."; },
  });
  const button = (t) => Array.from(shadow.querySelectorAll("button")).find((b) => b.textContent === t);
  button("Write a cover letter").click();
  await new Promise((r) => setTimeout(r, 0));
  assert.match(shadow.textContent, /Waiting for your Claude/);
  assert.equal(used, null);
  await new Promise((r) => setTimeout(r, 60));
  assert.ok(looks >= 3);
  const use = button("Use this cover letter");
  assert.equal(use.hidden, false);
  assert.equal(used, null, "nothing goes into the form until the applicant presses use");
  use.click();
  await new Promise((r) => setTimeout(r, 0));
  assert.equal(used, ready);
  panel.remove(doc);
});

test("Stop waiting ends the polling", async () => {
  const doc = formPage().window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), { ...quick, getCoverLetter: async () => null });
  let looks = 0;
  const shadow = panel.render(doc, {
    results, letterPollMs: 5,
    onWriteLetter: async () => ({ id: "p1", status: "pending" }),
    onLetterLookup: async () => { looks++; return null; },
    onUseLetter: async () => "",
  });
  const button = (t) => Array.from(shadow.querySelectorAll("button")).find((b) => b.textContent === t);
  button("Write a cover letter").click();
  await new Promise((r) => setTimeout(r, 30));
  button("Stop waiting").click();
  const seen = looks;
  await new Promise((r) => setTimeout(r, 40));
  assert.ok(looks <= seen + 1);
  panel.remove(doc);
});

test("no cover letter box when the form has no cover letter field", async () => {
  const dom = load("generic.html");
  const doc = dom.window.document;
  const results = await fillAll(scan(doc), buildFacts(sampleData()), quick);
  const shadow = panel.render(doc, { results, onWriteLetter: async () => LETTER, onLetterLookup: async () => null, onUseLetter: async () => "" });
  assert.doesNotMatch(shadow.textContent, /Write a cover letter/);
  panel.remove(doc);
});

test("existing hiring-system fixtures still fill with a letter lookup that finds nothing", async () => {
  for (const name of ["greenhouse-like.html", "hard-generic.html", "ats-custom.html"]) {
    const dom = load(name);
    const results = await fillPage(() => scan(dom.window.document), buildFacts(sampleData()), { ...quick, getCoverLetter: async () => null });
    assert.ok(results.some((r) => r.status === "filled"), name);
  }
});

// The service worker, run in a sandbox with a fake chrome and a mocked fetch.
function worker(fetchImpl) {
  const store = { local: { apiUrl: "http://localhost:8000" }, session: { accessToken: "tok", expiresAt: Date.now() / 1000 + 3600 } };
  const area = (o) => ({
    get: async (keys) => Object.fromEntries([].concat(keys).filter((k) => k in o).map((k) => [k, o[k]])),
    set: async (v) => Object.assign(o, v),
    remove: async () => {},
  });
  let handler = null;
  const sandbox = {
    chrome: {
      storage: { local: area(store.local), session: area(store.session) },
      runtime: { id: "me", getURL: () => "chrome-extension://me/", onMessage: { addListener: (f) => { handler = f; } } },
      commands: { onCommand: { addListener() {} } },
      tabs: { onRemoved: { addListener() {} } },
      permissions: { contains: async () => true },
      scripting: {},
    },
    indexedDB: { open: () => {
      const req = {};
      setTimeout(() => req.onsuccess && req.onsuccess(), 0);
      req.result = { transaction: () => {
        const tx = {};
        const get = { result: undefined };
        setTimeout(() => tx.oncomplete && tx.oncomplete(), 0);
        tx.objectStore = () => ({ get: () => get });
        return tx;
      } };
      return req;
    } },
    fetch: fetchImpl,
    importScripts: (f) => vm.runInContext(fs.readFileSync(path.join(__dirname, "../src", f), "utf8"), ctx),
    URL, URLSearchParams, btoa, console, setTimeout,
  };
  const ctx = vm.createContext(sandbox);
  ctx.globalThis = ctx;
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/background.js"), "utf8"), ctx);
  return (message) => new Promise((resolve) => handler(message, { id: "me", url: "https://jobs.example.test/apply", tab: { id: 1 } }, resolve).valueOf());
}

const json = (body, status = 200) => ({ ok: status < 400, status, json: async () => body, headers: new Map() });

test("service worker: lookup, write and file calls go to the configured server only", async () => {
  const seen = [];
  const send = worker(async (url, init) => {
    seen.push({ url, method: init.method, body: init.body && JSON.parse(init.body), auth: init.headers.Authorization });
    if (url.includes("/file?")) {
      return { ok: true, status: 200, headers: { get: () => "application/pdf; charset=x" }, arrayBuffer: async () => new Uint8Array([37, 80]).buffer };
    }
    if (init.method === "POST") return json({ ...LETTER, status: "pending" });
    return json({ letter: LETTER, match: "job" });
  });
  const found = await send({ id: "x", type: "coverLetter", pageUrl: "https://jobs.example.test/apply", company: "Initech", title: "Intern" });
  assert.equal(found.ok, true, found.error);
  assert.equal(found.data.match, "job");
  assert.equal(seen[0].url, "http://localhost:8000/autofill/cover-letter?page_url=https%3A%2F%2Fjobs.example.test%2Fapply&company=Initech&title=Intern");
  assert.equal(seen[0].auth, "Bearer tok");

  const written = await send({ type: "coverLetterWrite", pageUrl: "https://jobs.example.test/apply", company: "Initech", title: "Intern", posting: "Build payments" });
  assert.equal(written.data.status, "pending");
  assert.equal(JSON.stringify(seen[1].body), JSON.stringify({ page_url: "https://jobs.example.test/apply", company: "Initech", title: "Intern", posting: "Build payments" }));

  const file = await send({ type: "coverLetterFile", id: LETTER.id, format: "pdf" });
  assert.equal(JSON.stringify(file.data), JSON.stringify({ type: "application/pdf", base64: "JVA=" }));
  assert.equal(seen[2].url, `http://localhost:8000/autofill/cover-letter/${LETTER.id}/file?format=pdf`);
  assert.ok(seen.every((c) => c.url.startsWith("http://localhost:8000/")));

  assert.equal((await send({ type: "coverLetterFile", id: "../x", format: "pdf" })).ok, false);
  assert.equal((await send({ type: "coverLetterFile", id: LETTER.id, format: "exe" })).ok, false);
});

test("service worker: a missing format answers with its status so the next one is tried", async () => {
  const send = worker(async () => json({ detail: "PDF isn't available" }, 501));
  const r = await send({ type: "coverLetterFile", id: LETTER.id, format: "pdf" });
  assert.equal(r.ok, false);
  assert.equal(r.status, 501);
  assert.match(r.error, /PDF/);
});
