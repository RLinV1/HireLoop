"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const { sampleData, worker } = require("./helpers.js");
const submit = require("../src/content/submit.js");
const code = require("../src/content/code.js");
const fill = require("../src/content/fill.js");

const MINUTE = 60 * 1000;
const PANEL = "chrome-extension://me/src/popup/popup.html";
const SITE = "https://jobs.acme.example/verify?step=2";
const FORM = '<form><label for="c">Verification code</label><input id="c"><button type="button">Verify</button></form>';
const ME = { ...sampleData(), gmail_codes: "on" };
const ROUTE = `/applicants/${ME.applicant_id}/gmail/code`;
const FOUND = { code: "482913", sender: "no-reply@acme.example", at: "2026-12-28T12:00:30Z", for_page: true, reason: null };
const NOTHING = { code: null, sender: null, at: null, for_page: false, reason: "none" };
const src = (file) => fs.readFileSync(path.join(__dirname, "..", "src", file), "utf8");
const tick = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const until = async (ready) => { while (!ready()) await tick(1); };
const plain = (value) => JSON.parse(JSON.stringify(value));

function frame(frameId, url, html = FORM) {
  const { document, location } = new JSDOM(`<!doctype html><body>${html}</body>`, { url }).window;
  const clicks = [];
  document.addEventListener("click", (e) => clicks.push(e.target));
  return { frameId, documentId: `document-${frameId}`, document, location, clicks, root: {}, files: [], value: () => document.getElementById("c")?.value };
}

function tab({ url = SITE, frames = [frame(0, SITE)], answer = FOUND, status = 200, session = {}, onRun = () => {}, setTimeout, me = ME, meStatus = 200, refuse = false } = {}) {
  const calls = [];
  const opened = [];
  const send = worker(async (address, init = {}) => {
    const { pathname } = new URL(address);
    if (pathname !== ROUTE) return pathname === "/autofill/me" ? new Response(JSON.stringify(me), { status: meStatus }) : new Response(JSON.stringify({ account: { login: "a" }, created: true }));
    calls.push(JSON.parse(init.body));
    return new Response(JSON.stringify(typeof answer === "function" ? await answer() : answer), { status });
  }, { setTimeout, chromeExtra: {
    tabs: { get: async (id) => ({ id, url }), create: async (one) => { if (refuse) throw new Error(`Invalid url: ${one.url}`); opened.push(plain(one)); } },
    scripting: { executeScript: async ({ target, files, func, args = [] }) => {
      await onRun({ target, files, func });
      const into = target.documentIds ? frames.filter((f) => target.documentIds.includes(f.documentId)) : frames.filter((f) => target.allFrames || !f.frameId);
      if (!into.length) throw new Error("No document with id");
      return into.map((f) => {
        if (files) {
          f.files.push(...files);
          f.root.__jfh = { submit, code, fill };
        }
        const run = func && new Function("document", "location", "globalThis", `return (${func})`)(f.document, f.location, f.root);
        return { frameId: f.frameId, documentId: f.documentId, result: run ? run(...args) : undefined };
      });
    } },
  } });
  Object.assign(send.store.session, structuredClone(session));
  return { send, calls, opened, frames, store: send.store.session, kept: () => JSON.stringify(send.store),
    open: async (link, tabId = 1) => plain(await send({ type: "codeLinkOpen", tabId, link }, 1, PANEL, { tab: undefined })),
    check: async () => plain(await send({ type: "codeCheckNow", tabId: 1 }, 1, PANEL, { tab: undefined })) };
}

test("one press is one wide check of the last 15 minutes for the tab's own address", async () => {
  const before = Date.now();
  const w = tab({ answer: NOTHING });
  const reply = await w.send({ type: "codeCheckNow", tabId: 1, url: "https://victim.example/", pageUrl: "https://victim.example/" }, 1, PANEL, { tab: undefined });
  assert.deepEqual(plain(reply), { ok: true, data: { filled: false, code: null, sender: null, reason: "none" } });
  assert.equal(w.calls.length, 1);
  const { since, ...rest } = w.calls[0];
  assert.deepEqual(rest, { url: SITE, wide: true });
  const age = Date.parse(since) - (before - 15 * MINUTE);
  assert.ok(age >= 0 && age < 5000, since);
});

test("the panel learns the setting without checking Gmail, and only a known answer counts", async () => {
  for (const [gmail_codes, said] of [["on", "on"], ["off", "off"], [null, null], [undefined, null], ["yes", null]]) {
    const w = tab({ me: { ...ME, gmail_codes } });
    assert.equal((await w.send({ type: "gmailCodes" }, 1, PANEL, { tab: undefined })).data, said);
    assert.equal(w.calls.length, 0);
  }
  assert.equal((await tab({ meStatus: 500 }).send({ type: "gmailCodes" }, 1, PANEL, { tab: undefined })).ok, false);
});

test("a press with the setting off says so and sends no page address", async () => {
  for (const gmail_codes of ["off", null]) {
    const w = tab({ me: { ...ME, gmail_codes } });
    const reply = await w.check();
    assert.equal(reply.ok, false);
    assert.equal(reply.status, 409);
    assert.equal(w.calls.length, 0);
  }
});

test("a page may neither check Gmail nor read the status or the setting", async () => {
  const w = tab();
  for (const type of ["codeCheckNow", "codeLinkOpen", "codeStatusOf", "gmailCodes"]) {
    const reply = await w.send({ type, tabId: 1 }, 1, SITE);
    assert.equal(reply.ok, false);
    assert.match(reply.error, /Not allowed from a page/);
  }
  assert.equal(w.calls.length, 0);
});

test("a tab with no web address gets a line, not a check", async () => {
  for (const url of [null, "", "chrome://extensions/", "file:///C:/form.html", "about:blank"]) {
    const w = tab({ url });
    const reply = await w.check();
    assert.equal(reply.ok, false, String(url));
    assert.match(reply.error, /Open the page that asks for the code/);
    assert.equal(w.calls.length, 0);
  }
});

test("a code for the page is typed into its box, kept from the panel and never verified", async () => {
  const w = tab({ session: { queueTabs: { 1: { jobId: "x", url: SITE, state: "needs_you" } } } });
  assert.deepEqual((await w.check()).data, { filled: true, code: null, sender: FOUND.sender, reason: null });
  assert.equal(w.frames[0].value(), FOUND.code);
  assert.deepEqual(w.frames[0].clicks, []);
  assert.ok(!w.frames[0].files.some((f) => f.endsWith("code-watch.js")), "no automatic wait is started");
  assert.ok(!JSON.stringify(w.store).includes(FOUND.code), "the code is never stored");
});

const typed = () => {
  const f = frame(0, SITE);
  submit.watchTyping(f.document, () => true);
  f.document.getElementById("c").dispatchEvent(new f.document.defaultView.Event("input", { bubbles: true }));
  return f;
};
for (const [name, options] of Object.entries({
  "the email isn't for the page": { answer: { ...FOUND, for_page: false } },
  "for_page only looks true": { answer: { ...FOUND, for_page: "yes" } },
  "the page has no code box": { frames: [frame(0, SITE, "<p>Hello</p>")] },
  "the box holds something": { frames: [frame(0, SITE, FORM.replace('id="c"', 'id="c" value="7"'))] },
  "the person typed in the box and cleared it": { frames: [typed()] },
  "the tab went to another site": { frames: [frame(0, "https://other.example/verify")] },
  "only another site's frame has a box": { frames: [frame(0, SITE, ""), frame(3, "https://ads.example/verify")] },
  "the page can't be reached": { onRun: () => { throw new Error("Cannot access this page"); } },
  "the page changed after it was looked at": { onRun: ({ target }) => { if (target.documentIds) throw new Error("No document with id"); } },
  "the page never answers": { onRun: () => new Promise(() => {}), setTimeout: (done, ms, ...args) => setTimeout(done, 1, ...args) },
})) {
  test(`the code goes to the panel and nothing is typed when ${name}`, async () => {
    const w = tab(options);
    const before = w.frames.map((f) => f.value());
    assert.deepEqual((await w.check()).data, { filled: false, code: FOUND.code, sender: FOUND.sender, reason: null });
    assert.deepEqual(w.frames.map((f) => f.value()), before);
    for (const f of w.frames.slice(1)) assert.deepEqual(f.files, []);
    assert.ok(!JSON.stringify(w.store).includes(FOUND.code));
  });
}

test("a frame of the tab's own site is filled, and only one box ever is", async () => {
  const inner = tab({ frames: [frame(0, SITE, ""), frame(2, "https://jobs.acme.example/widget")] });
  assert.equal((await inner.check()).data.filled, true);
  assert.equal(inner.frames[1].value(), FOUND.code);
  const both = tab({ frames: [frame(2, "https://jobs.acme.example/widget"), frame(0, SITE)] });
  await both.check();
  assert.deepEqual(both.frames.map((f) => f.value()), ["", FOUND.code], "the page itself first");
});

test("a page whose other frames can't be entered is still filled", async () => {
  const w = tab({ onRun: ({ target }) => { if (target.allFrames) throw new Error("Cannot access contents of the frame"); } });
  assert.equal((await w.check()).data.filled, true);
});

test("several codes are named, and a refusal keeps its status and words", async () => {
  assert.deepEqual((await tab({ answer: { ...NOTHING, reason: "several" } }).check()).data, { filled: false, code: null, sender: null, reason: "several" });
  for (const status of [409, 429, 502]) {
    assert.deepEqual(await tab({ status, answer: { detail: "Wait a minute." } }).check(), { ok: false, error: "Wait a minute.", status });
  }
});

const wait = (since = Date.now() - 1000) => ({
  codePending: { 1: { site: "jobs.acme.example", since: new Date(since).toISOString(), until: since + 15 * MINUTE } },
  codeStatus: { 1: { state: "waiting", sender: "", at: since } },
});

for (const filled of [true, false]) {
  test(`a press that ${filled ? "filled" : "handed out"} the page's code ends the tab's automatic wait`, async () => {
    const w = tab({ frames: [frame(0, SITE, filled ? FORM : "")], session: wait() });
    assert.equal((await w.check()).data.filled, filled);
    assert.equal((await w.send({ type: "codePending" }, 1, SITE)).data, null);
    assert.equal((await w.send({ type: "codeLook" }, 1, SITE)).ok, false);
    assert.equal((await w.send({ type: "codeStatus", state: "waiting" }, 1, SITE, { frameId: 0 })).data, false);
    assert.equal((await w.send({ type: "codeStatusOf", tabId: 1 }, 1, PANEL, { tab: undefined })).data, null);
    assert.equal(w.calls.length, 1);
  });
}

test("another company's code leaves the automatic wait for the right one alone", async () => {
  const w = tab({ answer: { ...FOUND, for_page: false }, session: wait() });
  assert.equal((await w.check()).data.code, FOUND.code);
  assert.ok((await w.send({ type: "codePending" }, 1, SITE)).data);
  assert.equal((await w.send({ type: "codeStatusOf", tabId: 1 }, 1, PANEL, { tab: undefined })).data.state, "waiting");
});

const STEPS = { "look at the frames": ({ target }) => target.allFrames, "load the files": ({ files }) => files, "type the code": ({ func, target }) => func && target.documentIds };

async function slow(t, isStep, ms) {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  let reached = false;
  let resume;
  let giveUp;
  let runs = 0;
  const gate = new Promise((r) => { resume = r; });
  const w = tab({
    onRun: async (run) => {
      runs += 1;
      if (!isStep(run)) return;
      reached = true;
      await gate;
    },
    setTimeout: (done, after, ...args) => { giveUp = { after, now: () => done(...args) }; },
  });
  const press = w.check();
  await until(() => reached);
  t.mock.timers.tick(ms);
  const before = runs;
  if (ms >= giveUp.after) giveUp.now();
  else resume();
  const reply = await press;
  resume();
  await tick(30);
  return { data: reply.data, value: w.frames[0].value(), more: runs - before };
}

for (const [name, isStep] of Object.entries(STEPS)) {
  test(`a page too slow to ${name} is never filled once the panel has the code`, async (t) => {
    const { data, value, more } = await slow(t, isStep, 5000);
    assert.deepEqual(data, { filled: false, code: FOUND.code, sender: FOUND.sender, reason: null });
    assert.equal(value, "");
    assert.equal(more, 0, "nothing more is injected");
  });

  test(`a page slow to ${name}, but in time, is filled and said to be`, async (t) => {
    const { data, value } = await slow(t, isStep, 4000);
    assert.deepEqual(data, { filled: true, code: null, sender: FOUND.sender, reason: null });
    assert.equal(value, FOUND.code);
  });
}

test("the page stops typing a little before the panel stops waiting", async (t) => {
  const { data, value } = await slow(t, STEPS["type the code"], 4900);
  assert.equal(data.code, FOUND.code);
  assert.equal(value, "");
});

for (const [name, change] of [
  ["rewrites the code", (doc) => { doc.getElementById("c").value = "482-913"; }],
  ["replaces the box", (doc) => { doc.querySelector("form").outerHTML = FORM; }],
]) {
  test(`a page that ${name} gets no second try in another frame`, async () => {
    const top = frame(0, SITE);
    top.document.addEventListener("input", () => change(top.document), { once: true });
    const w = tab({ frames: [top, frame(2, "https://jobs.acme.example/widget")] });
    assert.deepEqual((await w.check()).data, { filled: false, code: FOUND.code, sender: FOUND.sender, reason: null });
    assert.equal(w.frames[1].value(), "");
  });
}

test("the automatic look that was under way hands out nothing after the press did", async () => {
  const answers = [];
  const w = tab({ session: wait(), answer: () => new Promise((r) => answers.push(r)) });
  const look = w.send({ type: "codeLook" }, 1, SITE, { frameId: 0, documentId: "document-0" });
  await until(() => answers.length === 1);
  const press = w.check();
  await until(() => answers.length === 2);
  answers[1](FOUND);
  assert.equal((await press).data.filled, true);
  answers[0](FOUND);
  assert.equal((await look).data.code, null);
});

test("a press that found nothing leaves the automatic wait alone, and so does one older than the sign-up", async () => {
  const none = tab({ answer: NOTHING, session: wait() });
  await none.check();
  assert.ok((await none.send({ type: "codePending" }, 1, SITE)).data);
  assert.equal((await none.send({ type: "codeStatusOf", tabId: 1 }, 1, PANEL, { tab: undefined })).data.state, "waiting");
  let answer;
  const late = tab({ answer: () => new Promise((r) => { answer = r; }) });
  const press = late.check();
  await until(() => answer);
  Object.assign(late.store, wait(Date.now()));
  answer(FOUND);
  await press;
  assert.ok((await late.send({ type: "codePending" }, 1, SITE)).data);
});

async function panel(t, { signedIn = true, webUrl = "", codes = async () => ({ ok: true, data: "on" }), answer = () => ({ ok: true, data: { filled: false, code: null, sender: null, reason: "none" } }), opens = () => ({ ok: true, data: true }), statuses = {}, clipboard = async () => {} } = {}) {
  const dom = new JSDOM(src("popup/popup.html").replace(/<script[^>]*><\/script>/g, ""), { runScripts: "outside-only", url: "https://panel.example/" });
  t.after(() => dom.window.close());
  const { window } = dom;
  const sent = [];
  const copied = [];
  const opened = [];
  const on = { activated: [], updated: [], storage: [] };
  let account = { apiUrl: "https://a.example", webUrl, email: "sam@example.com", connected: true, signedIn };
  const reply = async (message) => {
    if (message.type === "codeCheckNow") return answer(message);
    if (message.type === "codeLinkOpen") return opens(message);
    if (message.type === "gmailCodes") return codes();
    if (message.type === "codeStatusOf") return { ok: true, data: statuses[message.tabId] || null };
    return { ok: true, data: message.type === "status" ? account : false };
  };
  const listen = (list) => ({ addListener: (f) => list.push(f) });
  window.chrome = {
    runtime: { id: "me", getManifest: () => ({ version: "1.0.0" }), onMessage: { addListener() {} },
      sendMessage: (message, done) => { sent.push(message); reply(message).then(done); } },
    storage: { local: { get: async () => ({}), set: async () => {} }, session: { get: async () => ({}) }, onChanged: listen(on.storage) },
    tabs: { create: async ({ url }) => { opened.push(url); }, query: async () => [{ id: 1, windowId: 1 }], getCurrent: async () => undefined, get: async (id) => ({ id, windowId: 1, url: SITE }),
      sendMessage: async () => {}, onActivated: listen(on.activated), onUpdated: listen(on.updated), onRemoved: { addListener() {} } },
  };
  Object.defineProperty(window.navigator, "clipboard", { value: { writeText: async (text) => { await clipboard(); copied.push(text); } } });
  window.__jfh = { job: { systemOf: () => null }, panel: { render() {} } };
  window.eval(["shared/server.js", "queue.js", "popup/sidebar.js", "popup/connect-prompt.js", "popup/popup.js"].map(src).join("\n"));
  await tick(30);
  const $ = (id) => window.document.getElementById(id);
  return { $, sent, copied, opened, statuses, window,
    checks: () => sent.filter((m) => m.type === "codeCheckNow"),
    text: () => $("code-line").closest("[role='status']").textContent.replace(/\s+/g, " ").trim(),
    press: async () => { $("check-code").click(); await tick(); },
    go: async (id) => { on.activated.forEach((f) => f({ tabId: id, windowId: 1 })); await tick(); },
    update: async (id, info) => { on.updated.forEach((f) => f(id, info, { id })); await tick(); },
    status: async (id, value) => {
      const oldValue = { ...statuses };
      if (value) statuses[id] = value;
      else delete statuses[id];
      on.storage.forEach((f) => f({ codeStatus: { oldValue, newValue: { ...statuses } } }, "session"));
      await tick();
    },
    signOut: async () => { account = { ...account, signedIn: false }; $("sign-out").click(); on.storage.forEach((f) => f({ email: {} }, "local")); await tick(); } };
}

test("the envelope shows only when this server offers codes, whether on or off", async (t) => {
  for (const [reply, shown] of [
    [{ ok: true, data: "on" }, true], [{ ok: true, data: "off" }, true], [{ ok: true, data: null }, false],
    [{ ok: true }, false], [{ ok: false, error: "Couldn't reach your server." }, false],
  ]) {
    const p = await panel(t, { codes: async () => reply });
    assert.equal(p.$("check-code").hidden, !shown, JSON.stringify(reply));
    assert.equal(p.$("message").textContent, "", "a failed read says nothing");
    assert.equal(p.checks().length, 0);
  }
});

test("the envelope stays hidden until the setting is known, and a late answer after sign-out is dropped", async (t) => {
  let known;
  const p = await panel(t, { codes: () => new Promise((r) => { known = r; }) });
  assert.equal(p.$("ready").hidden, false);
  assert.equal(p.$("check-code").hidden, true);
  await p.signOut();
  known({ ok: true, data: "on" });
  await tick();
  assert.equal(p.$("check-code").hidden, true);
});

test("the envelope shows only when signed in", async (t) => {
  assert.equal((await panel(t)).$("check-code").hidden, false);
  assert.equal((await panel(t, { signedIn: false })).$("check-code").hidden, true);
  const p = await panel(t);
  await p.signOut();
  assert.equal(p.$("check-code").hidden, true);
});

test("Gmail is checked only by a press: never by opening, switching tabs, loading or a status", async (t) => {
  const p = await panel(t);
  await p.go(2);
  await p.update(2, { status: "loading" });
  await p.update(2, { status: "complete", url: SITE, title: "x" });
  await p.status(2, { state: "waiting", sender: "", at: Date.now() });
  p.$("settings").click();
  await tick();
  assert.equal(p.checks().length, 0);
  await p.press();
  assert.deepEqual(plain(p.checks()), [{ type: "codeCheckNow", tabId: 2 }]);
});

test("the button waits for the answer, so a second press checks nothing", async (t) => {
  let done;
  const p = await panel(t, { answer: () => new Promise((r) => { done = r; }) });
  await p.press();
  assert.equal(p.$("check-code").disabled, true);
  await p.press();
  assert.equal(p.checks().length, 1);
  done({ ok: true, data: { filled: true, code: null, sender: "Acme <no-reply@acme.example>", reason: null } });
  await tick();
  assert.equal(p.$("check-code").disabled, false);
  assert.equal(p.text(), "Filled the code from Acme <no-reply@acme.example>");
  assert.equal(p.$("copy-code").hidden, true);
});

const HANDED = { ok: true, data: { filled: false, code: "482913", sender: "Evil <img src=x> <a@b.example>", reason: null } };

test("a code that wasn't filled shows after its sender, as plain text, with Copy", async (t) => {
  const p = await panel(t, { answer: () => HANDED });
  await p.press();
  assert.equal(p.text(), "Code from Evil <img src=x> <a@b.example>: 482913");
  assert.equal(p.$("copy-code").hidden, false);
  assert.equal(p.$("code-result").querySelector("img"), null);
  assert.ok(p.$("code-value").closest("[role='status']"));
  p.$("copy-code").click();
  await tick();
  assert.deepEqual(p.copied, ["482913"]);
  assert.equal(p.$("message").textContent, "Copied.");
});

test("a Copy Chrome refuses selects the code instead", async (t) => {
  const p = await panel(t, { answer: () => HANDED, clipboard: async () => { throw new Error("no"); } });
  await p.press();
  p.$("copy-code").click();
  await tick();
  assert.equal(p.window.getSelection().toString(), "482913");
  assert.match(p.$("message").textContent, /to copy/);
});

for (const [name, leave] of [
  ["the panel moves to another tab", (p) => p.go(2)],
  ["the page loads again", (p) => p.update(1, { status: "loading" })],
  ["the page's address changes", (p) => p.update(1, { url: `${SITE}&next` })],
  ["the person signs out", (p) => p.signOut()],
]) {
  test(`the code is gone once ${name}, shown or still on its way`, async (t) => {
    const p = await panel(t, { answer: () => HANDED });
    await p.press();
    await leave(p);
    assert.ok(!p.window.document.documentElement.outerHTML.includes("482913"));
    let done;
    const late = await panel(t, { answer: () => new Promise((r) => { done = r; }) });
    await late.press();
    await leave(late);
    done(HANDED);
    await tick();
    assert.ok(!late.window.document.documentElement.outerHTML.includes("482913"));
  });
}

test("with codes off, the envelope says to turn them on in HireLoop and opens that page", async (t) => {
  let answer = { ok: false, status: 409, error: "Off." };
  const p = await panel(t, { webUrl: "https://hire.example", codes: async () => ({ ok: true, data: "off" }), answer: () => answer });
  assert.equal(p.$("turn-on-codes").hidden, true);
  await p.press();
  assert.equal(p.$("code-line").textContent, "Turn on Fill Verification Codes From Gmail in HireLoop, under Settings > Notifications.");
  assert.equal(p.$("message").textContent, "");
  assert.equal(p.$("turn-on-codes").hidden, false);
  p.$("turn-on-codes").click();
  await tick();
  assert.deepEqual(p.opened, ["https://hire.example/settings/notifications"]);
  answer = { ok: true, data: { filled: false, code: null, sender: null, reason: "none" } };
  await p.press();
  assert.equal(p.$("turn-on-codes").hidden, true, "gone once codes are on");
});

test("with no safe web address the envelope only says where to turn codes on", async (t) => {
  for (const webUrl of ["", "javascript:alert(1)", "not an address"]) {
    const p = await panel(t, { webUrl, answer: () => ({ ok: false, status: 409, error: "Off." }) });
    await p.press();
    assert.match(p.$("code-line").textContent, /Settings > Notifications/);
    assert.equal(p.$("turn-on-codes").hidden, true, webUrl);
  }
});

test("the panel's Settings holds no switch for verification codes", () => {
  assert.doesNotMatch(src("popup/popup.html"), /Fill Verification Codes/);
  assert.doesNotMatch(src("background.js"), /setGmailCodes/);
});

test("each empty answer and refusal has its own short line", async (t) => {
  let answer;
  const p = await panel(t, { answer: () => answer });
  for (const [reason, line] of [["none", "No verification code in the last 15 minutes."], ["several", "More than one code came. Open Gmail to pick the right one."]]) {
    answer = { ok: true, data: { filled: false, code: null, sender: null, reason } };
    await p.press();
    assert.equal(p.$("code-line").textContent, line);
  }
  for (const [status, error, line] of [
    [429, "Too many tries. Wait 2 minutes and try again."], [502, "Gmail could not be reached (OSError)."],
  ]) {
    answer = { ok: false, status, error };
    await p.press();
    assert.equal(p.$("message").textContent, line || error);
    assert.equal(p.$("message").className, "error");
    assert.equal(p.$("code-line").textContent, "", "the last answer is gone");
  }
});

test("the automatic wait shows for the panel's own tab, and not once it is over", async (t) => {
  const now = Date.now();
  const p = await panel(t, { statuses: { 1: { state: "waiting", sender: "", at: now }, 2: { state: "waiting", sender: "", at: now - 3 * MINUTE }, 3: { state: "none", sender: "", at: now } } });
  const line = () => p.$("code-status").textContent;
  assert.equal(line(), "Waiting for the code from Gmail");
  assert.ok(p.$("code-status").matches("[role='status']"));
  await p.status(2, { state: "filled", sender: "x@other.example", at: now });
  assert.equal(line(), "Waiting for the code from Gmail");
  await p.press();
  assert.equal(p.$("code-line").textContent, "No verification code in the last 15 minutes.");
  await p.status(1, { state: "filled", sender: "no-reply@acme.example", at: now + 1 });
  assert.equal(line(), "Filled the code from no-reply@acme.example");
  assert.equal(p.$("code-line").textContent, "", "an older press's answer gives way");
  await p.status(1, { state: "verified", sender: "no-reply@acme.example", at: now + 2 });
  assert.equal(line(), "Filled the code from no-reply@acme.example");
  await p.go(3);
  assert.equal(line(), "");
  p.statuses[2] = { state: "waiting", sender: "", at: now - 3 * MINUTE };
  await p.go(2);
  assert.equal(line(), "", "a wait older than 2 minutes is over");
});

test("while the server fails, the panel says it is still looking and keeps a pressed code", async (t) => {
  const p = await panel(t, { answer: () => HANDED });
  await p.press();
  await p.status(1, { state: "retrying", sender: "", at: Date.now() });
  assert.equal(p.$("code-status").textContent, "Still looking for your code");
  assert.equal(p.$("code-value").textContent, "482913");
});

test("the wait ending doesn't take the pressed code away", async (t) => {
  const p = await panel(t, { answer: () => HANDED, statuses: { 1: { state: "waiting", sender: "", at: Date.now() } } });
  await p.press();
  await p.status(1, null);
  assert.equal(p.$("code-status").textContent, "");
  assert.equal(p.$("code-value").textContent, "482913");
});

test("a page that waits again keeps the shown code, and one that filled its own clears it", async (t) => {
  for (const state of ["filled", "verified"]) {
    const p = await panel(t, { answer: () => HANDED });
    const now = Date.now();
    await p.press();
    await p.status(1, { state: "none", sender: "", at: now });
    await p.status(1, { state: "waiting", sender: "", at: now + 1 });
    assert.equal(p.$("code-status").textContent, "Waiting for the code from Gmail");
    assert.equal(p.$("code-value").textContent, "482913");
    assert.match(p.text(), /^Code from .*: 482913$/);
    assert.equal(p.$("copy-code").hidden, false);
    await p.status(1, { state, sender: "no-reply@acme.example", at: now + 2 });
    assert.equal(p.$("code-status").textContent, "Filled the code from no-reply@acme.example");
    assert.equal(p.text(), "");
    assert.equal(p.$("copy-code").hidden, true);
  }
});

test("a new wait replaces a line that holds no code", async (t) => {
  const p = await panel(t);
  await p.press();
  assert.equal(p.text(), "No verification code in the last 15 minutes.");
  await p.status(1, { state: "waiting", sender: "", at: Date.now() });
  assert.equal(p.text(), "");
});

test("the envelope shows a code, never types it, while another company on the same hiring system signed up too", async () => {
  const url = "https://careers-beta.icims.com/verify";
  const codeSignUps = [{ tabId: 9, site: "careers-acme.icims.com", until: Date.now() + MINUTE }];
  const w = tab({ url, frames: [frame(0, url)], session: { codeSignUps } });
  assert.deepEqual(await w.check(), { ok: true, data: { filled: false, code: FOUND.code, sender: FOUND.sender, reason: null } });
  assert.equal(w.frames[0].value(), "");
});

const WD = "https://acme.wd5.myworkdayjobs.com/en-US/Careers/login";
const LINK = "https://acme.wd5.myworkdayjobs.com/en-US/Careers/activate/made-up-token/";
const LINKED = { ...NOTHING, sender: "Workday <no-reply@otp.workday.com>", at: FOUND.at, for_page: true, link: LINK };

test("a press with no code hands the panel the email's link and opens nothing", async () => {
  const w = tab({ url: WD, answer: LINKED, session: wait() });
  assert.deepEqual((await w.check()).data, { filled: false, code: null, sender: LINKED.sender, reason: "none", link: LINK });
  assert.deepEqual(w.opened, []);
  assert.ok(!w.kept().includes("made-up-token"));
  assert.equal(w.store.codePending[1].closed, undefined, "the automatic wait goes on");
});

test("a code wins over a link", async () => {
  const w = tab({ answer: { ...FOUND, link: "https://jobs.acme.example/verify/x" } });
  assert.deepEqual((await w.check()).data, { filled: true, code: null, sender: FOUND.sender, reason: null });
});

const BAD_LINKS = [
  undefined, null, 7, "", "javascript:alert(1)", "/activate/x",
  LINK.replace("https:", "http:"), LINK.replace("https://", "https://sam@"), LINK.replace("https://", "https://sam:pw@"),
  LINK.replace(".com/", ".com:8443/"), LINK.replace("acme.", "other."), LINK.replace("acme.wd5.myworkdayjobs.com", "evil.example"),
  LINK.replace(".com/", ".com.evil.example/"), LINK.replace("acme", "\u0430cme"), LINK.replace("https://", "https://evil.example\\@"),
  ` ${LINK}`, `${LINK}\n`, LINK + "x".repeat(2000),
];

test("a link that isn't the page's own is dropped, and never opened", async () => {
  for (const link of BAD_LINKS) {
    const w = tab({ url: WD, answer: { ...LINKED, link } });
    assert.deepEqual((await w.check()).data, { filled: false, code: null, sender: null, reason: "none" }, String(link));
    const reply = await w.open(link);
    assert.equal(reply.ok, false, String(link));
    assert.ok(!reply.error.includes("http"));
    assert.deepEqual(w.opened, []);
  }
  const other = tab({ url: WD, answer: { ...LINKED, for_page: false } });
  assert.equal((await other.check()).data.link, undefined);
});

test("a link may be on another host of the page's hiring system only", async () => {
  for (const [page, link, yes] of [
    ["https://careers-acme.icims.com/x", "https://login.icims.com/verify/x", true],
    ["https://wd5.myworkdaysite.com/x", "https://acme.wd5.myworkdayjobs.com/activate/x", true],
    ["https://careers-acme.icims.com/x", "https://boards.greenhouse.io/verify/x", false],
    ["https://careers.acme.example/x", "https://login.acme.example/verify/x", false],
    ["https://a.co.uk/x", "https://b.co.uk/verify/x", false],
  ]) assert.equal((await tab({ url: page }).open(link)).ok, yes, link);
});

test("the button's press opens the link once, in a new tab, and a moved page opens nothing", async () => {
  const w = tab({ url: WD });
  assert.equal((await w.open(LINK)).ok, true);
  assert.deepEqual(w.opened, [{ url: LINK }]);
  assert.ok(!w.kept().includes("made-up-token"));
  for (const url of [SITE, "chrome://extensions/"]) {
    const moved = tab({ url });
    assert.equal((await moved.open(LINK)).ok, false);
    assert.deepEqual(moved.opened, []);
  }
  const refused = await tab({ url: WD, refuse: true }).open(LINK);
  assert.equal(refused.ok, false);
  assert.ok(!refused.error.includes("made-up-token"));
});

test("the automatic look never passes a link to the page", async () => {
  const w = tab({ session: wait(), answer: { ...LINKED, link: "https://jobs.acme.example/verify/x" } });
  const reply = await w.send({ type: "codeLook" }, 1, SITE, { frameId: 0, documentId: "document-0" });
  assert.equal(reply.ok, true);
  assert.ok(!JSON.stringify(reply).includes("verify/x"));
  assert.deepEqual(w.opened, []);
});

const EMAILED = { ok: true, data: { filled: false, code: null, sender: "Workday <img src=x> <a@b.example>", reason: "none", link: LINK } };

test("the panel shows the email's sender, the link's host and a button, and opens it only on a press", async (t) => {
  const p = await panel(t, { answer: () => EMAILED });
  assert.equal(p.$("open-link").hidden, true);
  await p.press();
  assert.equal(p.text(), "Here's the email from Workday <img src=x> <a@b.example>. Opens acme.wd5.myworkdayjobs.com");
  assert.equal(p.$("code-result").querySelector("img"), null);
  assert.equal(p.$("open-link").hidden, false);
  assert.equal(p.$("open-link").textContent, "Open Verification Link");
  assert.equal(p.$("copy-code").hidden, true);
  assert.ok(!p.window.document.documentElement.outerHTML.includes("made-up-token"));
  const opens = () => plain(p.sent.filter((m) => m.type === "codeLinkOpen"));
  assert.deepEqual(opens(), []);
  p.$("open-link").click();
  await tick();
  assert.deepEqual(opens(), [{ type: "codeLinkOpen", tabId: 1, link: LINK }]);
});

test("a link that can't be opened says so", async (t) => {
  const p = await panel(t, { answer: () => EMAILED, opens: () => ({ ok: false, error: "No." }) });
  await p.press();
  p.$("open-link").click();
  await tick();
  assert.equal(p.$("message").textContent, "No.");
  assert.equal(p.$("message").className, "error");
});

test("a new wait keeps the link's button, and a filled code takes it away", async (t) => {
  const p = await panel(t, { answer: () => EMAILED });
  await p.press();
  await p.status(1, { state: "waiting", sender: "", at: Date.now() });
  assert.equal(p.$("open-link").hidden, false);
  await p.status(1, { state: "filled", sender: "x@acme.example", at: Date.now() + 1 });
  assert.equal(p.$("open-link").hidden, true);
  assert.equal(p.text(), "");
});

for (const [name, leave] of [
  ["the panel moves to another tab", (p) => p.go(2)],
  ["the page loads again", (p) => p.update(1, { status: "loading" })],
  ["the page's address changes", (p) => p.update(1, { url: `${SITE}&next` })],
  ["the person signs out", (p) => p.signOut()],
]) {
  test(`the link is gone once ${name}, shown or still on its way`, async (t) => {
    const p = await panel(t, { answer: () => EMAILED });
    await p.press();
    await leave(p);
    let done;
    const late = await panel(t, { answer: () => new Promise((r) => { done = r; }) });
    await late.press();
    await leave(late);
    done(EMAILED);
    await tick();
    for (const one of [p, late]) {
      assert.equal(one.$("open-link").hidden, true);
      assert.equal(one.text(), "");
      one.$("open-link").click();
      await tick();
      assert.ok(!JSON.stringify(one.sent).includes("made-up-token"));
    }
  });
}
