"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");
const { compileFile, load, sampleData, worker } = require("./helpers.js");
const submit = require("../src/content/submit.js");
const code = require("../src/content/code.js");
const fillModule = require("../src/content/fill.js");

const START = Date.parse("2026-12-28T12:00:00Z");
const MINUTE = 60 * 1000;
const BOX = '<label for="c">Verification code</label><input id="c">';
const FORM = `<form>${BOX}<button type="button">Verify</button></form>`;
const NOTHING = { code: null, sender: null, at: null, for_page: false, reason: "none" };
const FOUND = { code: "482913", sender: "no-reply@acme.example", at: "2026-12-28T12:00:30Z", for_page: true, reason: null };
const settle = async () => { for (let i = 0; i < 4; i++) await new Promise((r) => setImmediate(r)); };

function watching(t, html = FORM, replies = {}) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: START });
  const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { url: "https://jobs.acme.example/verify" }).window;
  const doc = dom.document;
  let human = false;
  submit.watchTyping(doc, () => human);
  const sent = [];
  const presses = [];
  doc.addEventListener("click", (e) => presses.push(e.target.textContent));
  const answers = { codePending: { until: START + 15 * MINUTE }, codeLook: NOTHING, codePress: "it presses Verify for you only in Auto Apply's tabs", codeStatus: true, ...replies };
  const chrome = { runtime: { sendMessage: async (message) => {
    sent.push(message);
    const answer = answers[message.type];
    const data = typeof answer === "function" ? await answer(message) : answer;
    return data instanceof Error ? { ok: false, error: data.message } : { ok: true, data };
  } } };
  const root = { __jfh: { submit, code, fill: fillModule } };
  const inject = async () => {
    compileFile("content/code-watch.js", ["chrome", "globalThis", "document", "MutationObserver"])(chrome, root, doc, dom.MutationObserver);
    await pass(0);
  };
  const pass = async (ms) => {
    await settle();
    t.mock.timers.tick(ms);
    await settle();
  };
  const count = (type) => sent.filter((m) => m.type === type).length;
  const type = (value) => {
    const el = doc.getElementById("c");
    el.value = value;
    human = true;
    el.dispatchEvent(new dom.Event("input", { bubbles: true }));
    human = false;
  };
  return { doc, sent, presses, answers, inject, pass, count, type, ns: root.__jfh, looks: () => count("codeLook"),
    states: () => sent.filter((m) => m.type === "codeStatus").map((m) => m.state) };
}

test("with no pending sign-up, a code box is never looked up", async (t) => {
  const p = watching(t, FORM, { codePending: null });
  await p.inject();
  await p.pass(MINUTE);
  assert.deepEqual(p.sent, [{ type: "codePending" }]);
});

test("a page the worker refuses is never looked up", async (t) => {
  const p = watching(t, FORM, { codePending: new Error("no") });
  await p.inject();
  await p.pass(MINUTE);
  assert.equal(p.looks(), 0);
});

test("a pending sign-up with no code box looks nothing up until the box appears", async (t) => {
  const p = watching(t, "<p>Thanks</p>");
  await p.inject();
  await p.pass(3 * MINUTE);
  assert.equal(p.looks(), 0);
  p.doc.body.insertAdjacentHTML("beforeend", FORM);
  await p.pass(250);
  await p.pass(0);
  assert.equal(p.looks(), 1);
});

test("a box a page only uncovers is found too", async (t) => {
  const p = watching(t, `<div id="step" style="display:none">${FORM}</div>`);
  await p.inject();
  assert.equal(p.looks(), 0);
  p.doc.getElementById("step").style.display = "";
  await p.pass(250);
  await p.pass(0);
  assert.equal(p.looks(), 1);
});

test("a page that never stops changing still has its box found", async (t) => {
  const p = watching(t, "<p>Thanks</p>");
  await p.inject();
  p.doc.body.insertAdjacentHTML("beforeend", FORM);
  for (let i = 0; i < 6; i++) {
    p.doc.body.append("tick");
    await p.pass(100);
  }
  assert.equal(p.looks(), 1);
});

test("a page asks for one look at a time, even when its box is redrawn meanwhile", async (t) => {
  let answer;
  const p = watching(t, FORM, { codeLook: () => new Promise((r) => { answer = r; }) });
  await p.inject();
  p.doc.querySelector("form").remove();
  await p.pass(250);
  p.doc.body.insertAdjacentHTML("beforeend", FORM);
  await p.pass(250);
  await p.pass(0);
  assert.equal(p.looks(), 1);
  answer(FOUND);
  await p.pass(0);
  assert.equal(p.doc.getElementById("c").value, FOUND.code);
});

test("injecting again while it runs changes nothing", async (t) => {
  const p = watching(t);
  await p.inject();
  await p.inject();
  await p.pass(5000);
  assert.equal(p.count("codePending"), 1);
  assert.equal(p.looks(), 2);
});

test("a found code is filled, looking stops and the sender is told", async (t) => {
  const p = watching(t);
  await p.inject();
  p.answers.codeLook = FOUND;
  await p.pass(5000);
  assert.equal(p.doc.getElementById("c").value, "482913");
  assert.deepEqual(p.sent.filter((m) => m.type === "codeStatus"), [
    { type: "codeStatus", state: "waiting", sender: "" }, { type: "codeStatus", state: "filled", sender: FOUND.sender },
  ]);
  for (let i = 0; i < 4; i++) await p.pass(5000);
  assert.equal(p.looks(), 2);
  assert.deepEqual(p.presses, [], "outside Auto Apply's tabs Verify is left to the person");
});

for (const [name, answer] of Object.entries({
  "for another site": { ...FOUND, for_page: false },
  "whose for_page only looks true": { ...FOUND, for_page: "yes" },
  "that is empty": { ...FOUND, code: "" },
  "where several fit": { ...NOTHING, reason: "several" },
})) {
  test(`an answer ${name} fills nothing and looking goes on`, async (t) => {
    const p = watching(t, FORM, { codeLook: answer });
    await p.inject();
    await p.pass(5000);
    assert.equal(p.doc.getElementById("c").value, "");
    assert.equal(p.looks(), 2);
  });
}

for (const [name, act, status] of [
  ["the person types in the box", (p) => p.type("4"), "none"],
  ["the person typed and cleared the box", (p) => { p.type("4"); p.type(""); }, "none"],
  ["the box goes away", (p) => p.doc.querySelector("form").remove(), "none"],
  ["stop runs", (p) => p.ns.codeWatch.stop(), "none"],
  ["the switch is off", (p) => { p.answers.codeLook = { off: true }; }, "none"],
  ["the server answers an error", (p) => { p.answers.codeLook = new Error("429"); }, "none"],
]) {
  test(`looking stops when ${name}`, async (t) => {
    const p = watching(t);
    await p.inject();
    act(p);
    await p.pass(5000);
    const looks = p.looks();
    for (let i = 0; i < 4; i++) await p.pass(5000);
    assert.equal(p.looks(), looks);
    assert.ok(looks <= 2);
    assert.equal(p.states().at(-1), status);
  });
}

for (const [name, act] of [
  ["the person typed meanwhile", (p) => p.type("9")],
  ["the person typed and cleared it meanwhile", (p) => { p.type("9"); p.type(""); }],
  ["stop ran meanwhile", (p) => p.ns.codeWatch.stop()],
  ["the page filled it meanwhile", (p) => { p.doc.getElementById("c").value = "7"; }],
  ["the box went meanwhile", (p) => p.doc.querySelector("form").remove()],
]) {
  test(`a late answer fills nothing when ${name}`, async (t) => {
    let answer;
    const p = watching(t, FORM, { codeLook: () => new Promise((r) => { answer = r; }) });
    await p.inject();
    const box = p.doc.getElementById("c");
    act(p);
    const before = box.value;
    answer(FOUND);
    await p.pass(0);
    assert.equal(box.value, before);
    assert.ok(!p.states().includes("filled"));
  });
}

test("nothing is watched past the sign-up's 15 minutes", async (t) => {
  const p = watching(t, "<p>Thanks</p>", { codePending: { until: START + MINUTE } });
  await p.inject();
  await p.pass(MINUTE);
  p.doc.body.insertAdjacentHTML("beforeend", FORM);
  await p.pass(5000);
  assert.equal(p.looks(), 0);
});

test("Verify is pressed once when the worker allows it, and reported", async (t) => {
  const p = watching(t, FORM, { codeLook: FOUND, codePress: "" });
  await p.inject();
  await p.pass(250);
  assert.deepEqual(p.presses, ["Verify"]);
  assert.deepEqual(p.states(), ["waiting", "filled", "verified"]);
  for (let i = 0; i < 4; i++) await p.pass(5000);
  assert.deepEqual(p.presses, ["Verify"]);
});

test("the worker isn't asked for a press the page already refuses", async (t) => {
  const p = watching(t, `${FORM}<div class="g-recaptcha"></div>`, { codeLook: FOUND, codePress: "" });
  await p.inject();
  await p.pass(250);
  assert.equal(p.count("codePress"), 0);
  assert.deepEqual(p.presses, []);
});

for (const [name, act] of [
  ["stop ran", (p) => p.ns.codeWatch.stop()],
  ["a CAPTCHA came up", (p) => p.doc.body.insertAdjacentHTML("beforeend", '<div class="g-recaptcha"></div>')],
  ["the box was redrawn", (p) => { p.doc.querySelector("form").outerHTML = FORM; }],
]) {
  test(`Verify isn't pressed when ${name} while the worker was asked`, async (t) => {
    let allow;
    const p = watching(t, FORM, { codeLook: FOUND, codePress: () => new Promise((r) => { allow = r; }) });
    await p.inject();
    await p.pass(250);
    act(p);
    allow("");
    await p.pass(0);
    assert.deepEqual(p.presses, []);
    assert.ok(!p.states().includes("verified"));
  });
}

const SITE = "https://jobs.acme.example/signup";
const ME = { ...sampleData(), gmail_codes: "on", auto_apply: { submit_for_me: true, create_account_for_me: true } };
const ROUTE = `/applicants/${ME.applicant_id}/gmail/code`;

function signedUp({ answers = {}, statuses = {}, session = {}, local = {}, open = () => true, later, page } = {}) {
  const calls = [];
  const injected = [];
  const listeners = { updated: [], removed: [] };
  const all = { "/autofill/me": ME, "/site-accounts/for-page": { account: { login: "sam@example.com" }, created: true }, [ROUTE]: FOUND, ...answers };
  const send = worker(async (url, init = {}) => {
    const { pathname } = new URL(url);
    calls.push({ path: pathname, body: init.body && JSON.parse(init.body), at: Date.now() });
    const answer = all[pathname] ?? {};
    return new Response(JSON.stringify(typeof answer === "function" ? await answer() : answer), { status: statuses[pathname] || 200 });
  }, { local, setTimeout: later, chromeExtra: {
    scripting: { executeScript: async (options) => {
      injected.push(options);
      for (const id of options.target.documentIds || []) if (!(await open(id))) throw new Error("No document with id");
      return options.target.allFrames && page ? [{ frameId: 0, result: page }] : [];
    } },
    tabs: { onUpdated: { addListener: (f) => listeners.updated.push(f) }, onRemoved: { addListener: (f) => listeners.removed.push(f) } },
  } });
  Object.assign(send.store.session, structuredClone(session));
  return { send, calls, injected, all, statuses, store: send.store.session,
    signUp: (tab = 1, url = SITE) => send({ type: "siteAccountForSignup" }, tab, url),
    looks: () => calls.filter((c) => c.path === ROUTE),
    loaded: async (tab) => { listeners.updated.forEach((f) => f(tab, { status: "complete" })); await new Promise((r) => setTimeout(r, 50)); },
    closed: async (tab) => { listeners.removed.forEach((f) => f(tab)); await settle(); },
    files: () => injected.filter((i) => i.files).map((i) => ({ target: { ...i.target }, files: [...i.files] })) };
}

test("a filled sign-up is remembered for 15 minutes, a new one replaces it and a failed one doesn't", async () => {
  const w = signedUp();
  const before = Date.now();
  await w.signUp();
  const first = { ...w.store.codePending[1] };
  assert.equal(first.site, "jobs.acme.example");
  assert.ok(Date.parse(first.since) >= before);
  assert.equal(first.until - Date.parse(first.since), 15 * MINUTE);
  await new Promise((r) => setTimeout(r, 5));
  await w.signUp();
  assert.ok(Date.parse(w.store.codePending[1].since) > Date.parse(first.since));
  w.statuses["/site-accounts/for-page"] = 500;
  assert.equal((await w.signUp(2)).ok, false);
  assert.equal(w.store.codePending[2], undefined);
});

const reads = (w) => w.calls.filter((c) => c.path === "/autofill/me").length;

for (const gmail_codes of ["off", null, undefined, "yes", true]) {
  test(`a sign-up waits for no code when the setting is ${gmail_codes}, and drops an older wait`, async () => {
    const w = signedUp();
    await w.signUp();
    await w.send({ type: "codeStatus", state: "waiting" }, 1, SITE);
    w.all["/autofill/me"] = { ...ME, gmail_codes };
    delete w.store.bundle;
    const before = reads(w);
    const reply = await w.signUp();
    assert.equal(reply.ok, true);
    assert.equal(reply.data.created, true);
    assert.equal(w.store.codePending[1], undefined);
    assert.equal(w.store.codeStatus[1], undefined, "the panel stops saying it waits");
    assert.equal(reads(w) - before, 2, "the setting is read fresh once");
    assert.equal((await w.send({ type: "codePending" }, 1, SITE)).data, null);
    assert.equal((await w.send({ type: "codeLook" }, 1, SITE)).ok, false);
    await w.loaded(1);
    assert.deepEqual(w.files(), []);
    assert.equal(w.looks().length, 0);
  });
}

test("turning the setting on works at once, though the kept answer says off", async () => {
  const w = signedUp({ answers: { "/autofill/me": { ...ME, gmail_codes: "off" } } });
  await w.signUp();
  assert.equal(w.store.codePending?.[1], undefined);
  w.all["/autofill/me"] = ME;
  const before = reads(w);
  await w.signUp();
  assert.ok(w.store.codePending[1]);
  assert.equal(reads(w) - before, 1);
});

test("a kept answer that says on is not read again", async () => {
  const w = signedUp();
  await w.signUp();
  await w.signUp(2);
  assert.equal(reads(w), 1);
  assert.ok(w.store.codePending[2]);
});

for (const [name, change] of [
  ["fails", (w) => { w.statuses["/autofill/me"] = 500; }],
  ["never answers", (w) => { w.all["/autofill/me"] = () => new Promise(() => {}); }],
]) {
  test(`a sign-up still succeeds, with no wait, when reading the setting ${name}`, async () => {
    const w = signedUp({ answers: { "/autofill/me": { ...ME, gmail_codes: "off" } }, later: (done, ms, ...args) => setTimeout(done, 1, ...args) });
    await w.signUp();
    change(w);
    const reply = await w.signUp();
    assert.equal(reply.ok, true);
    assert.equal(reply.data.account.login, "sam@example.com");
    assert.equal(w.store.codePending?.[1], undefined);
  });
}

test("signing out while the setting is read leaves no wait behind", async () => {
  let answer;
  const w = signedUp({ answers: { "/autofill/me": { ...ME, gmail_codes: "off" } } });
  await w.signUp();
  w.all["/autofill/me"] = () => new Promise((r) => { answer = r; });
  const signing = w.signUp();
  for (const end = Date.now() + 5000; !answer && Date.now() < end;) await new Promise((r) => setTimeout(r, 1));
  assert.ok(answer, "the setting is read");
  await w.send({ type: "signOut" }, 1, "chrome-extension://me/src/popup/popup.html");
  answer(ME);
  await signing;
  assert.equal(w.store.codePending?.[1], undefined);
});

test("only the signed-up tab, on the same host and in time, may ask for the code", async () => {
  const w = signedUp();
  await w.signUp();
  const until = w.store.codePending[1].until;
  assert.deepEqual({ ...(await w.send({ type: "codePending" }, 1, SITE)).data }, { until });
  const refused = async (tab, url) => {
    assert.equal((await w.send({ type: "codePending" }, tab, url)).data, null, url);
    assert.equal((await w.send({ type: "codeLook" }, tab, url)).ok, false, url);
    assert.ok((await w.send({ type: "codePress" }, tab, url)).data, url);
    assert.equal((await w.send({ type: "codeStatus", state: "waiting" }, tab, url)).ok, false, url);
  };
  await refused(1, "https://mail.acme.example/");
  await refused(1, "https://jobs.acme.example.evil.example/");
  await refused(2, SITE);
  w.store.codePending[1].until = Date.now();
  await refused(1, SITE);
  assert.equal((await w.send({ type: "codeLook" }, 1, "chrome-extension://me/src/popup/popup.html")).ok, false);
  assert.equal(w.looks().length, 0);
});

test("the look names Chrome's page and the stored time, never what the message says", async () => {
  const w = signedUp();
  await w.signUp();
  const url = "https://jobs.acme.example/verify?step=2";
  const reply = await w.send({ type: "codeLook", url: "https://victim.example/", company: "Victim", wide: true, since: "2020-01-01T00:00:00Z" }, 1, url);
  assert.deepEqual(JSON.parse(JSON.stringify(reply.data)), FOUND);
  assert.deepEqual(w.looks().map(({ path, body }) => ({ path, body })), [{ path: ROUTE, body: { url, since: w.store.codePending[1].since } }]);
  assert.ok(!JSON.stringify(w.store).includes(FOUND.code), "the code is never stored");
});

test("a look says when the switch is off, tries a server error again, and passes other refusals on as errors", async () => {
  const w = signedUp({ statuses: { [ROUTE]: 409 } });
  await w.signUp();
  assert.deepEqual({ ...(await w.send({ type: "codeLook" }, 1, SITE)).data }, { off: true });
  for (const status of [401, 429]) {
    await w.signUp();
    w.statuses[ROUTE] = status;
    assert.equal((await w.send({ type: "codeLook" }, 1, SITE)).ok, false, String(status));
  }
  for (const status of [500, 502, 503]) {
    await w.signUp();
    w.statuses[ROUTE] = status;
    assert.deepEqual({ ...(await w.send({ type: "codeLook" }, 1, SITE)).data }, { retry: true, wait: 10000 }, String(status));
  }
});

for (const [name, broken] of [
  ["a server error", (j) => { j.statuses[ROUTE] = 503; return () => { delete j.statuses[ROUTE]; }; }],
  ["a server that can't be reached", (j) => { const answer = j.all[ROUTE]; j.all[ROUTE] = () => { throw new TypeError("Failed to fetch"); }; return () => { j.all[ROUTE] = answer; }; }],
]) {
  test(`${name} waits 10 seconds, then 20 each time, and the code is still filled`, async (t) => {
    let answer = NOTHING;
    const j = await journey(t, { answer: () => answer });
    const mend = broken(j);
    const page = await j.load();
    assert.equal(j.status(), "retrying");
    for (let i = 0; i < 14; i++) await j.pass(5000);
    assert.deepEqual(j.times(), [0, 10000, 30000, 50000, 70000]);
    mend();
    for (let i = 0; i < 8; i++) await j.pass(5000);
    assert.equal(j.status(), "waiting");
    answer = FOUND;
    await j.pass(5000);
    assert.equal(page.value(), "482913");
  });
}

test("a server that stays down is asked for 2 minutes only", async (t) => {
  const j = await journey(t);
  j.statuses[ROUTE] = 502;
  await j.load();
  for (let i = 0; i < 60; i++) await j.pass(5000);
  assert.deepEqual(j.times(), [0, 10000, 30000, 50000, 70000, 90000, 110000]);
  assert.equal(j.status(), "none");
});

test("a reload during the back-off waits it out", async (t) => {
  const j = await journey(t);
  j.statuses[ROUTE] = 502;
  await j.load();
  await j.pass(2000);
  await j.load();
  for (let i = 0; i < 9; i++) await j.pass(1000);
  assert.deepEqual(j.times(), [0, 10000]);
});

test("a finished page load gets the code files only in a signed-up tab that isn't Auto Apply's", async () => {
  const w = signedUp();
  await w.signUp(1);
  await w.signUp(3);
  await w.signUp(4);
  w.store.codePending[4].until = Date.now();
  w.store.queueTabs = { 3: { jobId: "x", url: SITE, state: "applied" } };
  for (const tab of [1, 2, 3, 4]) await w.loaded(tab);
  assert.deepEqual(w.files(), [{ target: { tabId: 1 }, files: ["text", "scan", "submit", "fill", "code", "code-watch"].map((f) => `src/content/${f}.js`) }]);
});

test("a sign-up carried over a restart goes on being watched", async () => {
  const entry = { site: "jobs.acme.example", since: new Date().toISOString(), until: Date.now() + MINUTE };
  const w = signedUp({ local: { carried: { codePending: { 1: entry } } } });
  await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual(w.files().map((i) => i.target), [{ tabId: 1 }]);
  assert.equal((await w.send({ type: "codePending" }, 1, SITE)).data.until, entry.until);
});

const QUEUE = { queueTabs: { 1: { jobId: "x", url: SITE, state: "needs_you" }, 5: { jobId: "y", url: SITE, state: "needs_you", refilled: true } } };
const press = (w, tab = 1, url = SITE) => w.send({ type: "codePress" }, tab, url).then((r) => r.data);

test("Verify is allowed once per tab and site, only in Auto Apply's own tabs", async () => {
  const w = signedUp({ session: QUEUE });
  for (const tab of [1, 2, 5]) await w.signUp(tab);
  assert.match(await press(w, 2), /only in Auto Apply/);
  assert.match(await press(w, 5), /restarted/);
  assert.equal(await press(w), "");
  assert.match(await press(w), /already pressed/);
  await w.signUp(1);
  assert.match(await press(w), /already pressed/, "a new sign-up on the site doesn't give it back");
  await w.signUp(1, "https://other.example/signup");
  assert.equal(await press(w, 1, "https://other.example/verify"), "");
});

test("a refused Verify isn't spent, and both settings are read fresh", async () => {
  const w = signedUp({ session: QUEUE });
  await w.signUp();
  for (const auto_apply of [{ submit_for_me: true }, { create_account_for_me: true }, { submit_for_me: "yes", create_account_for_me: true }, undefined]) {
    w.all["/autofill/me"] = { ...ME, auto_apply };
    assert.match(await press(w), /off/);
  }
  w.all["/autofill/me"] = ME;
  w.statuses["/autofill/me"] = 500;
  assert.match(await press(w), /couldn't check/);
  w.statuses["/autofill/me"] = 200;
  assert.equal(await press(w), "");
});

test("the latest status is kept per tab: a known state and a short sender, never a code", async () => {
  const w = signedUp();
  await w.signUp();
  for (const state of ["waiting", "filled", "verified", "none"]) {
    assert.equal((await w.send({ type: "codeStatus", state, sender: "x".repeat(5000), code: "482913" }, 1, SITE)).ok, true);
    const { at, ...kept } = w.store.codeStatus[1];
    assert.ok(at <= Date.now());
    assert.deepEqual(kept, { state, sender: "x".repeat(200) });
  }
  await w.send({ type: "codeStatus", state: "none", sender: { code: "482913" } }, 1, SITE);
  assert.equal(w.store.codeStatus[1].sender, "");
  assert.equal((await w.send({ type: "codeStatus", state: "482913" }, 1, SITE)).ok, false);
});

test("closing the tab or signing out forgets all of it", async () => {
  const w = signedUp({ session: QUEUE });
  const fill = async () => {
    w.store.queueTabs = structuredClone(QUEUE.queueTabs);
    await w.signUp();
    await press(w);
    await w.send({ type: "codeStatus", state: "waiting" }, 1, SITE);
    assert.ok(w.store.codePending[1] && w.store.codeStatus[1] && w.store.codePressed[1]);
  };
  await fill();
  await w.closed(1);
  for (const key of ["codePending", "codeStatus", "codePressed"]) assert.equal(w.store[key][1], undefined, key);
  await fill();
  await w.send({ type: "signOut" }, 1, "chrome-extension://me/src/popup/popup.html");
  for (const key of ["codePending", "codeStatus", "codePressed"]) assert.equal(w.store[key], undefined, key);
});

for (const [name, ok, expected, early] of [
  ["starts the watch after a sign-up is filled, and Stop ends it", true, ["start", "stop"]],
  ["starts no watch when the sign-up failed", false, ["stop"]],
  ["closes the sign-up when Stop came while it was made", true, ["stop", "stop"], true],
]) {
  test(`main.js ${name}`, async () => {
    const dom = load("workday-create-account.html", { url: SITE }).window;
    const calls = [];
    const filled = [];
    const ns = {
      scan: { scan: () => [{}], watchEmbedded: () => () => {}, embeddedForms: () => [], isFormAddress: () => true },
      job: { closedPosting: () => false, pageJob: () => ({}), jobText: () => "", pageText: () => "" },
      questionButton: { remove() {} },
      profile: { buildFacts: () => ({}), doesForSite: () => true },
      matcher: { abroad: () => false },
      fill: { targetOf() {}, clearMarks() {}, setText() {}, mark() {}, fillPage: () => new Promise((r) => filled.push(r)) },
      account: { find: () => ({ mode: "signup" }), maxLength: () => null, fill: () => [], watch: () => () => {} },
      review: { show() {} },
      codeWatch: { start: () => calls.push("start"), stop: () => calls.push("stop") },
    };
    const replies = { bundle: { ok: true, data: {} }, siteAccountForSignup: ok ? { ok, data: { account: { login: "a" }, created: true } } : { ok, error: "no" } };
    const chrome = { runtime: { sendMessage: (m, reply) => {
      if (early && m.type === "siteAccountForSignup") ns.stopFill();
      if (reply) reply(replies[m.type] || { ok: true, data: null });
    } } };
    compileFile("content/main.js", ["chrome", "globalThis", "window", "document", "location", "performance", "setTimeout", "MutationObserver"])(
      chrome, { __jfh: ns }, dom, dom.document, dom.location, { now: () => 1e9 }, (fn) => setTimeout(fn, 0), dom.MutationObserver);
    for (let i = 0; i < 200 && !filled.length; i++) await new Promise((r) => setTimeout(r, 5));
    assert.equal(filled.length, 1);
    if (!early) ns.stopFill();
    assert.deepEqual(calls, expected);
    dom.close();
  });
}

async function journey(t, { answer = NOTHING, ...options } = {}) {
  t.mock.timers.enable({ apis: ["setTimeout", "Date"], now: START });
  let shown = null;
  let documents = 0;
  const w = signedUp({ ...options, answers: { [ROUTE]: answer }, open: (id) => id === "x" || (Boolean(shown) && shown.id === id) });
  const pass = async (ms) => {
    for (let i = 0; i < 12; i++) {
      await settle();
      t.mock.timers.tick(i ? 0 : ms);
    }
    await settle();
  };
  const run = async (work) => {
    let out;
    work.then((v) => { out = v; });
    await pass(0);
    return out;
  };
  const leave = () => {
    if (shown) shown.ns.codeWatch.leave();
    shown = null;
  };
  const load = async (html = FORM, frameId = 0, keep = false) => {
    if (!keep) leave();
    const id = `document-${++documents}`;
    const dom = new JSDOM(`<!doctype html><body>${html}</body>`, { url: SITE }).window;
    const doc = dom.document;
    let gone = false;
    let human = false;
    submit.watchTyping(doc, () => human);
    const sendMessage = (message) => (gone ? new Promise(() => {}) : w.send(message, 1, SITE, { frameId, documentId: id, tab: { id: 1, url: SITE } })
      .then((reply) => (gone ? new Promise(() => {}) : reply)));
    const root = { __jfh: { submit, code, fill: fillModule } };
    const inject = async () => {
      compileFile("content/code-watch.js", ["chrome", "globalThis", "document", "MutationObserver"])({ runtime: { sendMessage } }, root, doc, dom.MutationObserver);
      await pass(0);
    };
    const page = { id, doc, inject, ns: { get codeWatch() { return { ...root.__jfh.codeWatch, leave: () => { gone = true; if (root.__jfhCodeWatch.run) root.__jfhCodeWatch.run.end(); } }; } },
      value: () => doc.getElementById("c").value,
      type: (value) => {
        doc.getElementById("c").value = value;
        human = true;
        doc.getElementById("c").dispatchEvent(new dom.Event("input", { bubbles: true }));
        human = false;
      } };
    if (!keep) shown = page;
    await inject();
    return page;
  };
  await run(w.signUp());
  return { ...w, pass, load, leave, run, times: () => w.looks().map((c) => c.at - START), status: () => w.store.codeStatus?.[1]?.state };
}

test("a code box is looked up at once, then every 5 seconds for 2 minutes, then never", async (t) => {
  const j = await journey(t);
  const page = await j.load();
  assert.equal(j.status(), "waiting");
  for (let i = 0; i < 23; i++) await j.pass(5000);
  assert.deepEqual(j.times(), Array.from({ length: 24 }, (_, i) => i * 5000));
  assert.equal(j.status(), "waiting");
  for (let i = 0; i < 5; i++) await j.pass(5000);
  await page.inject();
  await j.load();
  await j.pass(5000);
  assert.equal(j.times().length, 24);
  assert.equal(j.status(), "none");
});

test("reloads during the wait share one 2 minutes and never look within 5 seconds of the last look", async (t) => {
  const j = await journey(t);
  for (let i = 0; i < 70; i++) {
    await j.load();
    await j.pass(1700);
    await j.pass(400);
  }
  const times = j.times();
  assert.ok(times.length > 15, String(times.length));
  assert.ok(times.at(-1) < 2 * MINUTE);
  times.slice(1).forEach((at, i) => assert.ok(at - times[i] >= 5000, String(times)));
});

test("a box that goes and comes back keeps the same 2 minutes and 5 seconds", async (t) => {
  const j = await journey(t);
  const page = await j.load();
  for (let i = 0; i < 80; i++) {
    page.doc.querySelector("form").remove();
    await j.pass(300);
    page.doc.body.insertAdjacentHTML("beforeend", FORM);
    await j.pass(1400);
  }
  const times = j.times();
  assert.ok(times.length > 15 && times.at(-1) < 2 * MINUTE, String(times));
  times.slice(1).forEach((at, i) => assert.ok(at - times[i] >= 5000, String(times)));
});

test("a look that arrives a little early is late by that much, not lost", async (t) => {
  const j = await journey(t);
  const look = () => j.run(j.send({ type: "codeLook" }, 1, SITE, { frameId: 0, documentId: "x" }));
  await look();
  await j.pass(4990);
  assert.deepEqual({ ...(await look()).data }, { wait: 10 });
  assert.equal(j.looks().length, 1);
  await j.pass(10);
  await look();
  assert.deepEqual(j.times(), [0, 5000]);
});

test("a reload never opens a second look, and gets the code the old page was too late for", async (t) => {
  let found;
  const j = await journey(t, { answer: () => new Promise((r) => { found = r; }) });
  await j.load();
  const page = await j.load();
  for (let i = 0; i < 3; i++) await j.pass(5000);
  assert.equal(j.looks().length, 1);
  j.all[ROUTE] = FOUND;
  found(FOUND);
  await j.pass(0);
  assert.equal(page.value(), "");
  await j.pass(5000);
  assert.equal(page.value(), FOUND.code);
  assert.equal(j.looks().length, 2);
});

test("a filled code is never looked up or filled again after a reload", async (t) => {
  const j = await journey(t, { answer: FOUND });
  const first = await j.load();
  assert.equal(first.value(), FOUND.code);
  assert.equal(j.status(), "filled");
  for (let i = 0; i < 4; i++) {
    const again = await j.load();
    await j.pass(5000);
    assert.equal(again.value(), "");
  }
  assert.equal(j.looks().length, 1);
  assert.equal(j.status(), "filled");
  assert.ok(!JSON.stringify(j.store.codePending).includes(FOUND.code));
  assert.ok(!JSON.stringify(j.store.codePending).includes(FOUND.sender));
  j.injected.length = 0;
  await j.run(j.loaded(1));
  assert.deepEqual(j.files(), []);
});

test("Verify still works for the code that was just filled", async (t) => {
  const j = await journey(t, { answer: FOUND, session: QUEUE });
  const page = await j.load();
  let presses = 0;
  page.doc.addEventListener("click", () => { presses += 1; });
  await j.pass(250);
  assert.equal(presses, 1);
  assert.equal(j.status(), "verified");
});

for (const [name, act] of [
  ["the person typed in the box", (page) => page.type("4")],
  ["the person typed and cleared the box", (page) => { page.type("4"); page.type(""); }],
  ["Stop was pressed", (page) => page.ns.codeWatch.stop()],
]) {
  test(`a reload after ${name} looks nothing up, and a new sign-up does again`, async (t) => {
    const j = await journey(t);
    const page = await j.load();
    act(page);
    await settle();
    await j.load();
    for (let i = 0; i < 3; i++) await j.pass(5000);
    assert.equal(j.looks().length, 1);
    await j.run(j.signUp());
    await j.load();
    await j.pass(5000);
    assert.equal(j.looks().length, 3);
  });
}

test("starting again for a new sign-up doesn't close it", async (t) => {
  const j = await journey(t);
  const page = await j.load();
  await j.run(j.signUp());
  page.ns.codeWatch.start();
  await j.pass(0);
  await j.pass(5000);
  assert.equal(j.looks().length, 3);
});

test("an old look's answer never closes the sign-up that replaced it", async (t) => {
  let found;
  const j = await journey(t, { answer: () => new Promise((r) => { found = r; }) });
  const page = await j.load();
  await j.pass(1000);
  await j.run(j.signUp());
  page.ns.codeWatch.start();
  await j.pass(0);
  assert.equal(j.looks().length, 1, "the old look is still open");
  j.all[ROUTE] = { ...FOUND, code: "777777" };
  found(FOUND);
  await j.pass(0);
  assert.equal(page.value(), "");
  await j.pass(1000);
  assert.equal(page.value(), "777777");
  assert.equal(j.looks().length, 2);
  assert.equal(j.looks()[1].body.since, new Date(START + 1000).toISOString());
});

test("a code found after Stop is not handed out", async (t) => {
  let found;
  const j = await journey(t, { answer: () => new Promise((r) => { found = r; }) });
  const ask = (type) => j.send({ type }, 1, SITE, { frameId: 0, documentId: "x" });
  const look = ask("codeLook");
  await j.pass(0);
  await j.run(ask("codeClose"));
  found(FOUND);
  assert.equal((await j.run(look)).data.code, null);
});

test("a page that never answers holds up no other tab's sign-up", async () => {
  const w = signedUp({ open: () => new Promise(() => {}) });
  await w.signUp(1);
  w.send({ type: "codeLook" }, 1, SITE, { frameId: 0, documentId: "stuck" });
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(w.injected.length, 1, "the page is being checked");
  const reply = await Promise.race([w.signUp(2), new Promise((r) => setTimeout(r, 500, "blocked"))]);
  assert.equal(reply.ok, true);
  assert.ok(w.store.codePending[2]);
});

test("two frames of a tab share the looks, and only the one given the code says what became of it", async (t) => {
  const j = await journey(t);
  const top = await j.load();
  const inner = await j.load(FORM, 4, true);
  await j.pass(5000);
  j.all[ROUTE] = FOUND;
  for (let i = 0; i < 3; i++) await j.pass(5000);
  const times = j.times();
  times.slice(1).forEach((at, i) => assert.ok(at - times[i] >= 5000, String(times)));
  assert.equal([top, inner].filter((p) => p.value() === FOUND.code).length, 1);
  assert.equal(j.status(), "filled");
  inner.ns.codeWatch.leave();
});

for (const [name, first, second] of [
  ["one hiring system", "https://careers-acme.icims.com/verify", "https://careers-beta.icims.com/verify"],
  ["Workday's two domains", "https://acme.wd5.myworkdayjobs.com/verify", "https://wd3.myworkdaysite.com/verify"],
  ["a system on no list", "https://acme.fa.us2.oraclecloud.com/verify", "https://beta.fa.em3.oraclecloud.com/verify"],
  ["SuccessFactors' domains", "https://career4.successfactors.com/verify", "https://career5.sapsf.eu/verify"],
  ["one shared address", "https://wd3.myworkdaysite.com/recruiting/acme", "https://wd3.myworkdaysite.com/recruiting/beta"],
]) {
  test(`two sign-ups on ${name} never get each other's code, even once a tab closes`, async () => {
    const w = signedUp();
    await w.signUp(1, first);
    await w.signUp(2, second);
    for (const [tab, url] of [[1, first], [2, second]]) {
      assert.deepEqual({ ...(await w.send({ type: "codeLook" }, tab, url)).data }, NOTHING, url);
      assert.equal(w.store.codePending[tab].closed, undefined);
    }
    await w.closed(1);
    w.store.codePending[2].lookedAt = 0;
    assert.equal((await w.send({ type: "codeLook" }, 2, second)).data.code, null);
    w.store.codeSignUps.forEach((one) => { if (one.tabId === 1) one.until = Date.now() - 1; });
    w.store.codePending[2].lookedAt = 0;
    assert.equal((await w.send({ type: "codeLook" }, 2, second)).data.code, FOUND.code);
  });
}

test("a second sign-up elsewhere, or the same form filled again, doesn't hold back a code", async () => {
  const icims = "https://careers-acme.icims.com/verify";
  const w = signedUp();
  await w.signUp(1, icims);
  await w.signUp(1, icims);
  await w.signUp(2, "https://jobs.lever.co/acme");
  await w.signUp(3);
  await w.signUp(4, "https://careers.other-company.test/verify");
  assert.equal((await w.send({ type: "codeLook" }, 1, icims)).data.code, FOUND.code);
  assert.equal((await w.send({ type: "codeLook" }, 3, SITE)).data.code, FOUND.code);
});

test("a sign-up is remembered even when the setting can't be read", async () => {
  const first = "https://careers-acme.icims.com/verify";
  const second = "https://careers-beta.icims.com/verify";
  const w = signedUp({ answers: { "/autofill/me": { ...ME, gmail_codes: "off" } } });
  await w.signUp(1, first);
  assert.equal(w.store.codeSignUps, undefined);
  w.statuses["/autofill/me"] = 500;
  await w.signUp(1, first);
  w.statuses["/autofill/me"] = 200;
  w.all["/autofill/me"] = ME;
  await w.signUp(2, second);
  assert.equal((await w.send({ type: "codeLook" }, 2, second)).data.code, null);
});

test("signing out forgets the recent sign-ups", async () => {
  const w = signedUp();
  await w.signUp();
  assert.equal(w.store.codeSignUps.length, 1);
  await w.send({ type: "signOut" }, 1, "chrome-extension://me/src/popup/popup.html");
  assert.equal(w.store.codeSignUps, undefined);
});

test("a code the site puts in its address is neither kept nor sent with that address", async () => {
  for (const [said, left] of [
    ["done?verificationCode=482913&job=7", "done?job=7"], ["done?otp=482913", "done"], ["done?emailOtp=482913", "done"],
    ["done?security-code=AB12CD", "done"], ["done?authCode=482913", "done"], ["done?vcode=482913", "done"],
    ["verify?code=482913", "verify"], ["done?verify=1&code=482913", "done?verify=1"],
    ["app#/verify?code=482913&step=2", "app#/verify?step=2"], ["app#otp=482913", "app"],
    ["job?code=12345", "job?code=12345"], ["job?code=ENG-42", "job?code=ENG-42"], ["app#/job?code=12345", "app#/job?code=12345"],
    ["job?gh_jid=482913", "job?gh_jid=482913"], ["job?rootPath=a&hotProduct=b&notPosted=c", "job?rootPath=a&hotProduct=b&notPosted=c"],
    ["job?postalCode=48291", "job?postalCode=48291"], ["job?source=code", "job?source=code"],
  ]) {
    const w = signedUp();
    await w.send({ type: "bundle" }, 1, `https://jobs.acme.example/${said}`);
    assert.equal(new URLSearchParams(w.store.bundleKey).get("page_url"), `https://jobs.acme.example/${left}`);
  }
});

test("no tracker, sign-in or code request keeps or sends a code from the page's address", async () => {
  const page = "https://jobs.acme.example/apply?verificationCode=482913&job=7";
  const job = { company: "Acme", title: "Engineer" };
  const id = "11111111-1111-4111-8111-111111111111";
  const w = signedUp({ answers: { "/jobs/added-by-link": { job_id: id, stage: "in_progress" }, [ROUTE]: { ...FOUND, code: "775533" } } });
  const clean = (step) => {
    assert.ok(!JSON.stringify(w.store).includes("482913"), `${step} kept it`);
    assert.ok(!JSON.stringify(w.calls).includes("482913"), `${step} sent it`);
  };
  for (const message of [{ type: "formStarted", job }, { type: "siteAccountForSignup" }, { type: "siteAccountsForSignIn" }, { type: "codeLook" },
    { type: "submitAttempt", job, answers: [], said: 0 }, { type: "submitConfirmed", job }]) {
    await w.send(message, 1, page);
    clean(message.type);
  }
  const links = w.calls.filter((c) => c.path === "/jobs/added-by-link").map((c) => c.body.url);
  assert.deepEqual([...new Set(links)], ["https://jobs.acme.example/apply?job=7"]);
  assert.ok(w.calls.some((c) => c.path.endsWith("/gmail/notify")));
  assert.equal(w.looks().length, 1);
});

test("jobs told apart only by ?code= each go on the tracker", async () => {
  const w = signedUp({ answers: { "/jobs/added-by-link": { job_id: "11111111-1111-4111-8111-111111111111" } } });
  for (const code of ["12345", "67890"]) await w.send({ type: "formStarted", job: { company: "Acme", title: "Engineer" } }, 1, `https://jobs.acme.example/job?code=${code}`);
  assert.deepEqual(w.calls.filter((c) => c.path === "/jobs/added-by-link").map((c) => c.body.url),
    ["https://jobs.acme.example/job?code=12345", "https://jobs.acme.example/job?code=67890"]);
});

test("a refused submit on a page with a code in its address is not read as sent", async () => {
  const url = "https://jobs.acme.example/apply?verificationCode=482913";
  const later = (f, ms) => setTimeout(f, ms >= 5000 ? 0 : ms);
  for (const [at, sent] of [[url, false], ["https://jobs.acme.example/thanks", true]]) {
    const w = signedUp({ later, page: { url: at, text: "Thank you for applying" }, answers: { "/jobs/added-by-link": { job_id: "11111111-1111-4111-8111-111111111111" } } });
    await w.send({ type: "submitAttempt", job: { company: "Acme", title: "Engineer" }, answers: [], said: 1 }, 1, url);
    await new Promise((r) => setTimeout(r, 100));
    assert.equal(w.calls.some((c) => c.path === "/jobs/added-by-link"), sent, at);
  }
});
