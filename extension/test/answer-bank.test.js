"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { compileFile, sampleData, worker } = require("./helpers.js");
const { scan } = require("../src/content/scan.js");
const fill = require("../src/content/fill.js");
const answers = require("../src/content/answers.js");
const qb = require("../src/content/question-button.js");
const profile = require("../src/content/profile.js");

const HTML = `<form>
  <label for="tool">Which build tool do you prefer?</label><input id="tool" type="text">
  <label for="shift">Preferred shift for this schedule</label><select id="shift"><option value="">Select...</option><option>Day  Shift</option><option>Night shift</option></select>
  <fieldset><legend>Do you own a bicycle?</legend><label><input type="radio" name="bike" value="y"> Yes</label><label><input type="radio" name="bike" value="n"> No</label></fieldset>
  <fieldset><legend>Which editors do you use?</legend><label><input type="checkbox" name="ed"> Vim</label><label><input type="checkbox" name="ed"> Emacs</label><label><input type="checkbox" name="ed"> Nano</label></fieldset>
</form>`;

function page(html) {
  const dom = new JSDOM(html, { pretendToBeVisual: true });
  globalThis.CSS = dom.window.CSS || { escape: (s) => String(s).replace(/["\\]/g, "\\$&") };
  dom.window.CSS = globalThis.CSS;
  return dom.window.document;
}

const entry = (question, answer, own = true) => ({ question, answer, own });
const bankOf = (...entries) => Object.fromEntries(entries.map((e) => [answers.wording(e.question), e]));

async function filled(html, bank, extra = {}) {
  const doc = page(html);
  const facts = profile.buildFacts(sampleData());
  const results = await fill.fillPage(() => scan(doc), facts, { wait: async () => {} });
  const written = new WeakSet();
  await fill.fillFromBank(results, bank, facts, { written, wait: async () => {}, skip: () => false, ...extra });
  const of = (id) => results.find((r) => r.d.el === doc.getElementById(id) || r.d.el.name === id);
  return { doc, results, written, of };
}

test("a question's wording ignores case, spacing, curly quotes and an asterisk", () => {
  const { wording } = answers;
  assert.equal(wording("  What\u2019s  your \u201CGoal\u201D? *"), 'what\'s your "goal"?');
  assert.equal(wording("* Years of\n\tJava"), "years of java");
  assert.equal(wording("\u2018Left\u2019"), "\u2018left'");
  assert.equal(wording("A * B"), "a * b");
});

test("the Answer Bank fills a text box, a list, a radio and a checkbox group by exact option", async () => {
  const f = await filled(HTML, bankOf(
    entry("Which build tool do you prefer?", "Make"),
    entry("preferred shift  for this schedule *", "day shift"),
    entry("Do you own a bicycle?", "yes"),
    entry("Which editors do you use?", ["Vim", "Nano"]),
  ));
  const $ = (s) => f.doc.querySelector(s);
  assert.equal($("#tool").value, "Make");
  assert.equal($("#shift").selectedOptions[0].textContent, "Day  Shift");
  assert.equal($("[name=bike]").checked, true);
  assert.deepEqual([...f.doc.querySelectorAll("[name=ed]")].map((b) => b.checked), [true, false, true]);
  assert.equal(f.of("tool").status, "review");
  assert.equal(f.of("tool").reason, "From your Answer Bank: you answered this on an earlier application");
  assert.equal(f.written.has($("#tool")), false);
});

test("no near option is ever picked", async () => {
  const f = await filled(HTML, bankOf(entry("Preferred shift for this schedule", "Night"), entry("Which editors do you use?", ["Vim", "VS Code"])));
  assert.equal(f.doc.getElementById("shift").value, "");
  assert.deepEqual([...f.doc.querySelectorAll("[name=ed]")].map((b) => b.checked), [false, false, false]);
});

test("an answer HireLoop AI or Claude wrote counts as written", async () => {
  const f = await filled(HTML, bankOf(entry("Which build tool do you prefer?", "Make", false)));
  assert.equal(f.of("tool").reason, "From your Answer Bank: HireLoop AI or Claude wrote this, so check it");
  assert.equal(f.written.has(f.doc.getElementById("tool")), true);
});

test("a written pick on buttons holds the form as written", async () => {
  const doc = page(`<form><fieldset><legend>Do you own a bicycle?</legend><button type="button" aria-pressed="false">Yes</button><button type="button" aria-pressed="false">No</button></fieldset></form>`);
  const d = { el: doc.querySelector("button"), kind: "buttons" };
  qb.written.add(d.el);
  assert.equal(qb.holdsWritten([{ d }]), true);
});

test("a saved profile answer wins, and a field the person filled is left", async () => {
  const f = await filled(`<form><label for="first">First name</label><input id="first" type="text">
    <label for="tool">Which build tool do you prefer?</label><input id="tool" type="text" value="Ninja"></form>`,
  bankOf(entry("First name", "Nobody"), entry("Which build tool do you prefer?", "Make")));
  assert.equal(f.doc.getElementById("first").value, "Sam");
  assert.equal(f.doc.getElementById("tool").value, "Ninja");
});

test("sensitive, password, signature, consent, bot check, long, duplicated and odd boxes are left alone", async () => {
  const labels = [
    "What is your date of birth", "Type your signature here", "Are you a robot or human", "Which build tool do you prefer?", "Which build tool do you prefer?",
  ];
  const html = `<form>${labels.map((l, i) => `<label for="f${i}">${l}</label><input id="f${i}" type="text">`).join("")}
    <label for="pw">Type your secret word</label><input id="pw" type="password">
    <label for="short">Name your favorite tool</label><input id="short" type="text" maxlength="3">
    <label for="num">How many bicycles do you own</label><input id="num" type="number">
    <label><input type="checkbox" id="agree"> I agree to the terms of service</label></form>`;
  const f = await filled(html, bankOf(...labels.map((l) => entry(l, "Make")), entry("Type your secret word", "x"), entry("Name your favorite tool", "Make"),
    entry("How many bicycles do you own", "two"), entry("I agree to the terms of service", "Yes")),
  { skip: (d) => qb.botCheck(d.label) });
  assert.deepEqual([...f.doc.querySelectorAll("input:not([type=checkbox])")].map((b) => b.value), ["", "", "", "", "", "", "", ""]);
});

test("a textarea the saved draft answers otherwise is left to the draft", async () => {
  const html = `<form><label for="tool">Which build tool do you prefer?</label><input id="tool" type="text"></form>`;
  const bank = bankOf(entry("Which build tool do you prefer?", "Make"));
  const other = await filled(html, bank, { draft: [{ question: "Which build tool do you prefer?", answer: "Ninja" }] });
  assert.equal(other.doc.getElementById("tool").value, "");
  const same = await filled(html, bank, { draft: [{ question: "Which build tool do you prefer?", answer: "Make" }] });
  assert.equal(same.doc.getElementById("tool").value, "Make");
});

function marked(html, written) {
  const doc = page(html);
  return Object.fromEntries(answers.read(doc, written && written(doc)).answers.map((a) => [a.question, a.bank]));
}

const text = (label, value = "Make", type = "text") => `<label>${label}<input type="${type}" value="${value}"></label>`;

test("only reusable questions are marked for the Answer Bank", () => {
  const got = marked(`<form>
    ${text("Which build tool do you prefer?")}
    ${text("First name", "Sam")}
    ${text("Favorite tool")}
    ${text("Who referred you to us?")}
    ${text("Name of the employee you know")}
    ${text("Have you worked here before?")}
    ${text("Why do you want us?")}
    ${text("Which long story do you tell?", "x".repeat(301))}
    ${text("What is your date of birth?", "1")}
    <label>Tell us about a project<textarea>Built it.</textarea></label>
    <label><input type="checkbox" checked> I agree to the terms of service</label>
    <label>Preferred shift for this schedule<select><option value="">Select...</option><option selected>Day</option><option>Night</option></select></label>
  </form>`);
  assert.deepEqual(Object.keys(got).filter((q) => got[q]), ["Which build tool do you prefer?", "Preferred shift for this schedule"]);
  assert.deepEqual(got["Which build tool do you prefer?"], { choice: false });
  assert.deepEqual(got["Preferred shift for this schedule"], { choice: true, options: ["Day", "Night"] });
});

const JOB_ID = "11111111-2222-3333-4444-555555555555";
const APPLICANT = "00000000-0000-4000-8000-000000000001";
const BANK = `http://localhost:8000/applicants/${APPLICANT}/answer-bank`;
const job = { company: "Initech", title: "Backend Intern" };

function server({ bank = {}, bankStatus = 200, patchStatus = 200, sentStatus = 200 } = {}) {
  const seen = [];
  const reply = (status, body) => ({ ok: status < 400, status, json: async () => body, headers: new Map() });
  const fetchImpl = async (url, init) => {
    seen.push({ url, method: init.method, body: init.body && JSON.parse(init.body) });
    if (url.endsWith("/jobs/added-by-link")) return reply(200, { job_id: JOB_ID, stage: "in_progress" });
    if (url.includes("/autofill/me")) return reply(200, sampleData());
    if (url === BANK) return init.method === "PATCH" ? reply(patchStatus, { version: 2, kept_out: {} }) : reply(bankStatus, bank);
    if (url.endsWith("/sent")) return reply(sentStatus, {});
    return reply(200, { applied_at: "2026-12-15T00:00:00Z", sent: true });
  };
  return { seen, fetchImpl };
}

const sent = [
  { question: "Which build tool do you prefer?", answer: "Make", ai: false, bank: { choice: false } },
  { question: "Preferred shift for this schedule", answer: "Day", ai: true, bank: { choice: true, options: ["Day", "Night"] } },
  { question: "Do you own a bicycle?", answer: "Yes", ai: false, bank: { choice: true, options: ["Yes", "No"] } },
  { question: "Full name", answer: "Sam Seeker", ai: false },
];

const settled = () => new Promise((resolve) => setTimeout(resolve, 60));

async function submit(opts, list = sent) {
  const s = server(opts);
  const send = worker(s.fetchImpl);
  await send({ type: "submitAttempt", job, answers: list });
  const done = await send({ type: "submitConfirmed", job });
  await settled();
  return { ...s, send, done };
}

const patches = (seen) => seen.filter((c) => c.method === "PATCH");

test("a recorded application saves its new reusable answers, and /sent keeps its shape", async () => {
  const { seen, done } = await submit({ bank: bankOf(entry("Do you own a bicycle?", "Yes")) });
  assert.equal(done.data, true);
  assert.deepEqual(seen.find((c) => c.method === "PUT").body, { answers: sent.map(({ bank, ...a }) => a) });
  assert.deepEqual(patches(seen).map((c) => [c.url, c.body]), [[BANK, { set: [
    { question: "Which build tool do you prefer?", answer: "Make", review: false, choice: false, job_id: JOB_ID },
    { question: "Preferred shift for this schedule", answer: "Day", review: true, choice: true, options: ["Day", "Night"], job_id: JOB_ID },
  ] }]]);
  assert.ok(seen.findIndex((c) => c.method === "PATCH") > seen.findIndex((c) => c.method === "PUT"));
});

test("answers already kept for the application still reach the Answer Bank", async () => {
  const { seen } = await submit({ sentStatus: 409 });
  assert.equal(patches(seen).length, 1);
});

test("nothing is saved to the bank when /sent fails or the server has no bank", async () => {
  assert.equal(patches((await submit({ sentStatus: 500 })).seen).length, 0);
  assert.equal(patches((await submit({ bankStatus: 404 })).seen).length, 0);
});

test("a failing bank save leaves the application recorded, once and with no badge", async () => {
  const badges = [];
  const s = server({ patchStatus: 500 });
  const send = worker(s.fetchImpl, { chromeExtra: { action: { setBadgeText: async (b) => { badges.push(b.text); } } } });
  await send({ type: "submitAttempt", job, answers: sent });
  assert.equal((await send({ type: "submitConfirmed", job })).data, true);
  await settled();
  assert.equal(patches(s.seen).length, 1);
  assert.equal(badges.includes("!"), false);
});

test("a bank that never answers does not hold up the record", async () => {
  const s = server();
  const send = worker((url, init) => (url === BANK ? new Promise(() => {}) : s.fetchImpl(url, init)));
  await send({ type: "submitAttempt", job, answers: sent });
  assert.equal((await send({ type: "submitConfirmed", job })).data, true);
});

test("the page gets the bank with its bundle, cached, and only when it asks", async () => {
  const bank = bankOf(entry("Which build tool do you prefer?", "Make"));
  const s = server({ bank });
  const send = worker(s.fetchImpl);
  const gets = () => s.seen.filter((c) => c.url === BANK).length;
  assert.equal("answer_bank" in (await send({ type: "bundle" })).data, false);
  assert.equal(gets(), 0);
  assert.equal("answer_bank" in (await send({ type: "bundle", bank: true }, 1, "x", { tab: undefined })).data, false);
  assert.deepEqual(JSON.parse(JSON.stringify((await send({ type: "bundle", bank: true, fresh: true })).data.answer_bank)), bank);
  await send({ type: "bundle", bank: true });
  assert.equal(gets(), 1);
  assert.equal("bank" in send.store.local, false);
  await send({ type: "submitAttempt", job, answers: sent });
  await send({ type: "submitConfirmed", job });
  await settled();
  assert.equal("bank" in send.store.session, false);
  await send({ type: "bundle", bank: true });
  assert.equal((await send({ type: "signOut" }, 1, "chrome-extension://me/src/popup/popup.html", { tab: undefined })).ok, true);
  assert.equal("bank" in send.store.session, false);
});

test("a server without the bank still answers the bundle", async () => {
  const send = worker(server({ bankStatus: 404 }).fetchImpl);
  const got = await send({ type: "bundle", bank: true });
  assert.equal(got.ok, true);
  assert.equal("answer_bank" in got.data, false);
});

test("a fill on the page uses the bank", async () => {
  const doc = page(`<form><label for="tool">Which build tool do you prefer?</label><input id="tool" type="text"></form>`);
  const dom = doc.defaultView;
  const ns = {};
  for (const name of ["text", "scan", "matcher", "options", "profile", "submit", "fill", "answers", "question-button", "job"]) {
    ns[name.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = require(`../src/content/${name}.js`);
  }
  let view;
  ns.review = { show: (v) => { view = v; } };
  const replies = {
    bundle: (m) => ({ ...sampleData(), ...(m.bank ? { answer_bank: bankOf(entry("Which build tool do you prefer?", "Make")) } : {}) }),
    fillChoices: () => ({}),
    draftGet: () => [],
  };
  const chrome = { runtime: { sendMessage: (m, reply) => { setTimeout(() => reply && reply({ ok: true, data: replies[m.type] ? replies[m.type](m) : null }), 0); } } };
  compileFile("content/main.js", ["chrome", "globalThis", "window", "document", "location", "performance", "MutationObserver", "setTimeout"])(
    chrome, { __jfh: ns, jfhAts: {} }, dom, doc, dom.location, { now: () => 1e9 }, dom.MutationObserver, (fn, ms) => setTimeout(fn, ms).unref());
  for (let i = 0; i < 300 && !view; i++) await new Promise((r) => setTimeout(r, 10));
  assert.equal(doc.getElementById("tool").value, "Make");
  assert.equal(view.results[0].status, "review");
});

test("a fill tells the collector the site's values and the saved screeners", async () => {
  const doc = page(`<form>${text("Which build tool do you prefer?", "Make")}<label>Which shell do you use most?<input id="shell" type="text"></label>${yesNo(GOVERNMENT, "gov")}</form>`);
  const dom = doc.defaultView;
  const ns = {};
  for (const name of ["text", "scan", "matcher", "options", "profile", "submit", "fill", "answers", "question-button", "job", "submitted"]) {
    ns[name.replace(/-(\w)/g, (_, c) => c.toUpperCase())] = require(`../src/content/${name}.js`);
  }
  let heard = null;
  ns.submitted = { ...ns.submitted, watch: (_, hooks) => { heard = hooks; return () => {}; } };
  let view;
  ns.review = { show: (v) => { view = v; } };
  let sentAnswers;
  const replies = {
    bundle: () => sampleData(),
    fillChoices: () => ({}),
    draftGet: () => [],
    submitAttempt: (m) => { sentAnswers = m.answers; },
  };
  const chrome = { runtime: { sendMessage: (m, reply) => { setTimeout(() => reply && reply({ ok: true, data: replies[m.type] ? replies[m.type](m) : null }), 0); } } };
  compileFile("content/main.js", ["chrome", "globalThis", "window", "document", "location", "performance", "MutationObserver", "setTimeout"])(
    chrome, { __jfh: ns, jfhAts: {} }, dom, doc, dom.location, { now: () => 1e9 }, dom.MutationObserver, (fn, ms) => setTimeout(fn, ms).unref());
  for (let i = 0; i < 300 && !view; i++) await new Promise((r) => setTimeout(r, 10));
  doc.getElementById("shell").value = "zsh";
  doc.querySelectorAll("[name=gov]")[1].checked = true;
  await heard.onAttempt();
  assert.deepEqual(sentAnswers.map((a) => [a.question, Boolean(a.bank)]),
    [["Which build tool do you prefer?", false], ["Which shell do you use most?", true], [GOVERNMENT, true]]);
});

test("the result names the option's own label, so Clear can take the answer back", async () => {
  const f = await filled(HTML, bankOf(entry("Which editors do you use?", ["vim", "nano"])));
  const row = f.results.find((r) => r.d.kind === "checkboxes");
  assert.equal(row.value, "Vim; Nano");
  fill.clearFilled([row], f.written);
  assert.deepEqual([...f.doc.querySelectorAll("[name=ed]")].map((b) => b.checked), [false, false, false]);
});

test("a question about a skill is kept, one about a former employee is not", () => {
  const got = marked(`<form>${text("Do you know Python?")}${text("Are you a former employee of Acme?")}</form>`);
  assert.ok(got["Do you know Python?"]);
  assert.equal(got["Are you a former employee of Acme?"], undefined);
});

const yesNo = (legend, name, on) => `<fieldset><legend>${legend}</legend><label><input type="radio" name="${name}" value="y"> Yes</label><label><input type="radio" name="${name}" value="n"${on ? " checked" : ""}> No</label></fieldset>`;
const GOVERNMENT = "Have you ever been employed by a government agency?";
const CONVICTED = "Have you ever been convicted of a felony?";

test("a screener answered by hand is kept only while the profile holds none", () => {
  const html = `<form>${yesNo(GOVERNMENT, "gov", true)}${yesNo(CONVICTED, "crime", true)}</form>`;
  const marks = (opts) => answers.read(page(html), undefined, opts).answers.map((a) => [a.question, Boolean(a.bank)]);
  assert.deepEqual(marks({ unsaved: (key) => key === "prior_government_work" }), [[GOVERNMENT, true], [CONVICTED, false]]);
  assert.deepEqual(marks(), [[GOVERNMENT, false], [CONVICTED, false]]);
});

test("the bank answers an unsaved screener on a later form", async () => {
  const f = await filled(`<form>${yesNo(GOVERNMENT, "gov")}</form>`, bankOf(entry(GOVERNMENT, "No")));
  assert.equal(f.doc.querySelectorAll("[name=gov]")[1].checked, true);
  assert.equal(f.results[0].status, "review");
});

test("a date or a month is never saved", () => {
  const got = marked(`<form>${text("When did you last travel?", "2027-01-02", "date")}${text("Which month did you move?", "2027-01", "month")}</form>`);
  assert.deepEqual(Object.values(got), [undefined, undefined]);
});

test("a one-company question is never filled from the bank", async () => {
  const asked = "Have you applied here before?";
  const f = await filled(`<form><label for="a">${asked}</label><input id="a" type="text"></form>`, bankOf(entry(asked, "No")));
  assert.equal(f.doc.getElementById("a").value, "");
  const other = { d: { el: f.doc.getElementById("a"), kind: "text", label: "Which tool do you prefer?" }, key: "applied_here", status: "needs" };
  await fill.fillFromBank([other], bankOf(entry("Which tool do you prefer?", "Make")), {}, { skip: () => false });
  assert.equal(f.doc.getElementById("a").value, "");
});

test("a value the site put there is not saved until the person changes it", () => {
  const doc = page(`<form>${text("Which build tool do you prefer?", "Make")}<label>Which shell do you use most?<input type="text"></label></form>`);
  const before = new WeakMap();
  answers.remember(scan(doc), before);
  const [tool, shell] = doc.querySelectorAll("input");
  shell.value = "zsh";
  const marks = () => answers.read(doc, undefined, { before }).answers.map((a) => Boolean(a.bank));
  assert.deepEqual(marks(), [false, true]);
  answers.remember(scan(doc), before);
  assert.deepEqual(marks(), [false, true]);
  tool.value = "Ninja";
  assert.deepEqual(marks(), [true, true]);
});
