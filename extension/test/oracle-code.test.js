"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { compileFile, load, sampleData, worker } = require("./helpers.js");
const submit = require("../src/content/submit.js");
const code = require("../src/content/code.js");
const fillModule = require("../src/content/fill.js");

const HOST = "eofe.fa.us2.oraclecloud.com";
const URL_AT = `https://${HOST}/hcmUI/CandidateExperience/en/sites/CX_1/job/123/apply/email`;
const OTHER_SITE = `https://${HOST}/hcmUI/CandidateExperience/en/sites/CX_2/job/9/apply/email`;
const OTHER_HOST = "https://eofe.fa.us2.oraclecloud.com.evil.example/hcmUI/CandidateExperience/en/sites/CX_1/job/123/apply/email";
const APPLICANT = sampleData().applicant_id;
const ROUTE = `/applicants/${APPLICANT}/gmail/code`;
const ME = { ...sampleData(), gmail_codes: "on", auto_apply: { submit_for_me: true, create_account_for_me: true } };
const FOUND = { code: "482913", sender: "BNY <noreply@people.bny.com>", at: "2027-01-01T12:00:30Z", for_page: true, reason: null };
const NOTHING = { code: null, sender: null, at: null, for_page: false, reason: "none" };
const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

const digits = (n = 6) => Array.from({ length: n }, (_, i) =>
  `<input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" class="input-row__control pin-code-input__input" id="pin-code-${i + 1}" aria-label="Verification code digit ${i + 1}">`).join("");
const KEEP = '<label><input type="checkbox" id="keep-signed-in"> Keep me signed in</label>';
const pinForm = ({ boxes = digits(), extra = "", cls = "pin-code-verification", verify = "Verify" } = {}) =>
  `<form class="${cls}"><p>Confirm Your Identity</p><fieldset class="pin-code-fieldset"><div class="pin-code-input">${boxes}</div></fieldset>${extra}
  <button type="submit">${verify}</button><button type="button">Resend new code</button><button type="button">Cancel</button></form>`;

function oracle(html, url = URL_AT) {
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { url, pretendToBeVisual: true }).window;
  const doc = dom.document;
  doc.addEventListener("input", (e) => {
    const el = e.target;
    if (!el.classList.contains("pin-code-input__input")) return;
    el.value = /^[0-9]/.test(el.value) ? el.value[0] : "";
    const next = el.value && doc.getElementById(`pin-code-${Number(el.id.slice(-1)) + 1}`);
    if (next) next.focus();
  });
  const presses = [];
  doc.addEventListener("click", (e) => presses.push(e.target.textContent));
  doc.addEventListener("submit", (e) => e.preventDefault());
  return { dom, doc, presses, values: () => [...doc.querySelectorAll(".pin-code-input__input")].map((el) => el.value) };
}

test("Oracle's six boxes are one code box, filled one digit each and never saved as an answer", () => {
  const p = oracle(pinForm({ extra: KEEP }));
  const box = code.find(p.doc);
  assert.equal(box.els.length, 6);
  assert.equal([...box.els].every(code.isCodeBox), true);
  assert.equal(code.fill(box, "482913", fillModule.setText), true);
  assert.deepEqual(p.values(), ["4", "8", "2", "9", "1", "3"]);
});

for (const [name, html] of Object.entries({
  "five boxes": pinForm({ boxes: digits(5) }),
  "seven boxes": pinForm({ boxes: digits(7) }),
  "another form's class": pinForm({ cls: "login" }),
  "other ids": pinForm({ boxes: digits().replaceAll("pin-code-", "digit-") }),
  "a code of another length": pinForm(),
})) {
  test(`Oracle's group is not filled with ${name}`, () => {
    const p = oracle(html);
    const box = code.find(p.doc);
    const value = name === "a code of another length" ? "48291" : "482913";
    assert.equal(Boolean(box) && code.fill(box, value, fillModule.setText), false);
    assert.equal(p.values().join(""), "");
  });
}

function filledBox(options) {
  const p = oracle(pinForm(options));
  const box = code.find(p.doc);
  code.fill(box, "482913", fillModule.setText);
  return { ...p, box };
}

test("Oracle's Verify is pressed past Keep Me Signed In, and that box is left alone", () => {
  const p = filledBox({ extra: KEEP });
  assert.equal(submit.pressVerify(p.doc, p.box), true);
  assert.deepEqual(p.presses, ["Verify"]);
  assert.equal(p.doc.getElementById("keep-signed-in").checked, false);
});

for (const [name, options] of Object.entries({
  "another checkbox": { extra: '<label><input type="checkbox" id="terms"> I agree</label>' },
  "a text box": { extra: '<input type="text" aria-label="Last name">' },
  "a Continue button in place of Verify": { verify: "Continue" },
  "a CAPTCHA": { extra: '<div class="g-recaptcha"></div>' },
})) {
  test(`Oracle's Verify is not pressed with ${name}`, () => {
    const p = filledBox(options);
    assert.equal(submit.pressVerify(p.doc, p.box), false);
    assert.deepEqual(p.presses, []);
  });
}

function server({ me = ME, answer = FOUND, session = {}, page = null } = {}) {
  const calls = [];
  const send = worker(async (url, init = {}) => {
    const { pathname } = new URL(url);
    calls.push({ path: pathname, body: init.body && JSON.parse(init.body) });
    const body = pathname === "/autofill/me" ? me : pathname === ROUTE ? answer : {};
    return new Response(JSON.stringify(body), { status: 200 });
  }, { chromeExtra: {
    tabs: { get: async (id) => ({ id, url: URL_AT }), onUpdated: { addListener() {} }, onRemoved: { addListener() {} } },
    scripting: { executeScript: async ({ func, args = [], files, target }) => {
      if (files) return [];
      if (!page) return [];
      if (!page.world) {
        page.world = { submit, code, fill: fillModule };
        const chrome = { runtime: { sendMessage: (m) => send(m, 1, URL_AT) } };
        compileFile("content/code-watch.js", ["chrome", "globalThis", "document", "MutationObserver"])(chrome, { __jfh: page.world, __jfhCodeWatch: { run: {} } }, page.doc, page.dom.MutationObserver);
      }
      const result = await new Function("globalThis", "document", "location", `return (${func}).apply(null, arguments[3])`)(
        { __jfh: page.world }, page.doc, page.dom.location, args);
      return [{ frameId: 0, documentId: "d", result }];
    } },
  } });
  Object.assign(send.store.session, structuredClone(session));
  const as = (type, url = URL_AT, tab = 1, extra = {}) => send({ type, pins: true, ...extra }, tab, url).then((r) => r);
  return { send, calls, as, store: send.store.session, looks: () => calls.filter((c) => c.path === ROUTE) };
}

const refused = async (w, url, tab = 1) => {
  assert.equal((await w.as("codePending", url, tab)).data || null, null, url);
  assert.equal((await w.as("codeLook", url, tab)).ok, false, url);
  assert.notEqual((await w.as("codePress", url, tab)).data, "", url);
};

test("Oracle's email step starts a wait for that tab, and the sender alone says where", async () => {
  const w = server();
  const reply = await w.as("codeWait", URL_AT, 1, { url: OTHER_HOST, site: "victim.example" });
  assert.equal(reply.data, true);
  assert.equal(w.store.codePending[1].site, HOST);
  assert.deepEqual((await w.as("codeLook")).data, FOUND);
  assert.deepEqual(w.looks()[0].body.url, URL_AT);
});

test("a tab where nobody pressed Fill gets no code and no Verify", async () => {
  const w = server();
  await refused(w, URL_AT);
  assert.equal((await w.as("codeWait")).data, true);
  await refused(w, URL_AT, 2);
  assert.equal(w.looks().length, 0);
});

test("a page on another host can neither start a wait nor use one", async () => {
  const w = server();
  for (const url of [OTHER_HOST, "https://oraclecloud.com.example/sites/CX_1/x", "https://jobs.acme.example/apply"]) {
    assert.notEqual((await w.as("codeWait", url)).data, true, url);
  }
  assert.equal(w.store.codePending?.[1], undefined);
  await w.as("codeWait");
  await refused(w, OTHER_HOST);
  assert.equal(w.looks().length, 0);
});

test("a frame can't start a wait", async () => {
  const w = server();
  const reply = await w.send({ type: "codeWait" }, 1, URL_AT, { frameId: 3 });
  assert.equal(reply.ok, false);
  assert.equal(w.store.codePending?.[1], undefined);
});

test("another site on the same Oracle host gets no code and no Verify", async () => {
  const w = server();
  await w.as("codeWait");
  await refused(w, OTHER_SITE);
  assert.equal(w.looks().length, 0);
});

test("no wait starts while the switch is off", async () => {
  const w = server({ me: { ...ME, gmail_codes: "off" } });
  await w.as("codeWait");
  await refused(w, URL_AT);
});

test("Verify is allowed once in a tab the person filled, only for Oracle's boxes and with the setting on", async () => {
  const w = server();
  await w.as("codeWait");
  assert.notEqual((await w.as("codePress", URL_AT, 1, { pins: false })).data, "");
  assert.equal((await w.as("codePress")).data, "");
  assert.match((await w.as("codePress")).data, /already pressed/);
  const off = server({ me: { ...ME, auto_apply: { create_account_for_me: false } } });
  await off.as("codeWait");
  assert.match((await off.as("codePress")).data, /off/);
});

test("Auto Apply's tab keeps its own rules for Oracle's Verify", async () => {
  const queue = { queueTabs: { 1: { jobId: "x", url: URL_AT, state: "needs_you" } } };
  const w = server({ session: queue, me: { ...ME, auto_apply: { enabled: true, submit_for_me: false } } });
  await w.as("codeWait");
  assert.match((await w.as("codePress")).data, /Submit for me is off/);
});

function envelope(options) {
  const page = oracle(pinForm({ extra: KEEP }));
  return { page, w: server({ page, ...options }) };
}
const check = (w) => w.send({ type: "codeCheckNow", tabId: 1 }, 1, "chrome-extension://me/src/popup/popup.html", { tab: undefined });

test("the envelope presses Verify in a tab where the wait started", async () => {
  const { page, w } = envelope();
  await w.as("codeWait");
  assert.equal((await check(w)).data.filled, true);
  assert.deepEqual(page.values().join(""), "482913");
  assert.deepEqual(page.presses, ["Verify"]);
});

test("the envelope leaves Verify to the person in a tab where nobody pressed Fill", async () => {
  const { page, w } = envelope();
  assert.equal((await check(w)).data.filled, true);
  assert.deepEqual(page.presses, []);
});

test("the envelope types nothing for a code that isn't for the page", async () => {
  const { page, w } = envelope({ answer: { ...FOUND, for_page: false } });
  await w.as("codeWait");
  assert.equal((await check(w)).data.filled, false);
  assert.equal(page.values().join(""), "");
  assert.deepEqual(page.presses, []);
});

async function watching(t, { press = "" } = {}) {
  const p = oracle("<p>Email</p>");
  const answers = { codePending: { until: Date.now() + 60000 }, codeLook: FOUND, codePress: press, codeStatus: true };
  const sent = [];
  const chrome = { runtime: { sendMessage: async (m) => { sent.push(m); return { ok: true, data: answers[m.type] }; } } };
  const root = { __jfh: { submit, code, fill: fillModule } };
  compileFile("content/code-watch.js", ["chrome", "globalThis", "document", "MutationObserver"])(chrome, root, p.doc, p.dom.MutationObserver);
  t.after(() => root.__jfhCodeWatch.run && root.__jfhCodeWatch.run.end());
  await tick(50);
  p.doc.body.innerHTML = pinForm({ extra: KEEP });
  for (let i = 0; i < 200 && !sent.some((m) => m.type === "codePress"); i++) await tick(50);
  await tick(100);
  return { ...p, sent };
}

test("the code step that appears without a page load is filled and verified", async (t) => {
  const p = await watching(t);
  assert.equal(p.values().join(""), "482913");
  assert.deepEqual(p.presses, ["Verify"]);
  assert.deepEqual(p.sent.filter((m) => m.type === "codePress"), [{ type: "codePress", pins: true }]);
});

test("a refused press leaves Verify to the person", async (t) => {
  const p = await watching(t, { press: "Create Accounts and Sign In for Me is off" });
  assert.equal(p.values().join(""), "482913");
  assert.deepEqual(p.presses, []);
});

async function filling(url, page = "oracle-email.html", filled = true) {
  const dom = load(page, { url }).window;
  const sent = [];
  const calls = [];
  const el = dom.document.getElementById("mail");
  const ns = {
    scan: { scan: () => [{}], watchEmbedded: () => () => {}, embeddedForms: () => [], isFormAddress: () => true },
    job: { closedPosting: () => false, pageJob: () => ({}), jobText: () => "", pageText: () => "" },
    questionButton: { remove() {}, show() {}, holdsWritten: () => false, holdsGaps: () => false, holdsOdd: () => false, answerAll() {} },
    profile: { buildFacts: () => ({}), doesForSite: () => true },
    matcher: { abroad: () => false },
    submit,
    fill: { targetOf() {}, clearMarks() {}, setText() {}, mark() {}, watchAnswers: () => () => {}, answered: () => [], countLeft: () => ({ total: 1, needs: 0, questions: 0 }),
      fillPage: async () => (filled ? [{ status: "filled", d: { el } }] : [{ status: "kept", d: { el } }]) },
    review: { show() {} },
    codeWatch: { start: () => calls.push("start"), stop: () => calls.push("stop") },
  };
  const chrome = { runtime: { sendMessage: (m, reply) => {
    sent.push(m);
    if (reply) reply({ ok: true, data: m.type === "bundle" ? {} : m.type === "codeWait" ? true : null });
  } } };
  compileFile("content/main.js", ["chrome", "globalThis", "window", "document", "location", "performance", "setTimeout", "MutationObserver"])(
    chrome, { __jfh: ns }, dom, dom.document, dom.location, { now: () => 1e9 }, (fn) => setTimeout(fn, 0), dom.MutationObserver);
  for (let i = 0; i < 100 && !sent.some((m) => m.type === "queueFill"); i++) await tick(5);
  dom.close();
  return { sent: sent.map((m) => m.type), calls };
}

test("a fill of Oracle's email step asks to wait for its code and watches", async () => {
  const p = await filling(URL_AT);
  assert.equal(p.sent.includes("codeWait"), true);
  assert.deepEqual(p.calls, ["start"]);
});

test("a fill that filled nothing on the step, or another page, asks for no code", async () => {
  assert.equal((await filling(URL_AT, "oracle-email.html", false)).sent.includes("codeWait"), false);
  assert.equal((await filling("https://jobs.acme.example/apply", "generic.html")).sent.includes("codeWait"), false);
});
