"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const { sampleData, worker } = require("./helpers.js");

const src = (file) => fs.readFileSync(path.join(__dirname, "..", "src", file), "utf8");
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));
const plain = (value) => JSON.parse(JSON.stringify(value));

const WEB = "https://hire.example";
const OFF = { connected: false, address: null, canSend: true, error: null, from: null, on: true };
const ON = { ...OFF, connected: true, address: "sam@gmail.com" };
const SUPPORT = { ...OFF, from: "support@hire.example" };

async function panel(t, { state = OFF, webUrl = WEB } = {}) {
  const dom = new JSDOM(src("popup/popup.html").replace(/<script[^>]*><\/script>/g, ""), { runScripts: "outside-only", pretendToBeVisual: true });
  t.after(() => dom.window.close());
  const { window } = dom;
  const sent = [];
  const opened = [];
  const live = { state, signedIn: true, turnOn: async () => { live.state = { ...live.state, on: true }; return { ok: true }; } };
  const answer = async (type) => {
    if (type === "signOut") live.signedIn = false;
    if (type === "status" || type === "signOut") return { ok: true, data: { apiUrl: "https://a.test", webUrl, connected: true, signedIn: live.signedIn } };
    if (type === "turnOnEmails") return live.turnOn();
    if (type !== "emailNotifications") return { ok: true, data: false };
    const now = await live.state;
    return now ? { ok: true, data: now } : { ok: false, error: "HireLoop is down." };
  };
  window.chrome = {
    runtime: {
      id: "me", getManifest: () => ({ version: "1.0.0" }), onMessage: { addListener() {} },
      sendMessage: (message, done) => { sent.push(message.type); answer(message.type).then(done); },
    },
    storage: { local: { get: async () => ({}), set: async () => {} }, onChanged: { addListener() {} } },
    permissions: { request: async () => true },
    tabs: { query: async () => [], create: async ({ url }) => { opened.push(url); } },
    windows: { create: async ({ url, type }) => { opened.push(`${type} ${url}`); } },
  };
  window.eval("window.sidebar = () => () => {};");
  const later = [];
  const realTimeout = window.setTimeout.bind(window);
  window.setTimeout = (run, ms, ...rest) => (ms === 5000 ? later.push(run) : realTimeout(run, ms, ...rest));
  for (const file of ["shared/server.js", "popup/connect-prompt.js", "popup/popup.js"]) window.eval(src(file));
  await tick();
  const $ = (id) => window.document.getElementById(id);
  return {
    window, $, sent, opened, live,
    text: () => $("email-state").textContent,
    press: async (id) => { $(id).click(); await tick(); },
    focus: async () => { window.dispatchEvent(new window.Event("focus")); await tick(); },
    wait: async () => { for (const run of later.splice(0)) run(); await tick(); },
    asks: () => sent.filter((type) => type === "emailNotifications").length,
  };
}

test("not connected: one plain line, and the button opens the connect page in a small window", async (t) => {
  const p = await panel(t);
  assert.equal(p.text(), "HireLoop can email you from your own Gmail when a job is submitted or needs you.");
  assert.equal(p.$("email-open").textContent, "Connect Gmail");
  assert.equal(p.$("email-open").hidden, false);
  await p.press("email-open");
  assert.deepEqual(p.opened, [`popup ${WEB}/settings/notifications`]);
});

test("Manage still opens the website's Notifications in a tab", async (t) => {
  const p = await panel(t, { state: ON });
  await p.press("email-open");
  assert.deepEqual(p.opened, [`${WEB}/settings/notifications`]);
});

test("Turn On Emails turns them on in the panel and opens nothing", async (t) => {
  for (const webUrl of [WEB, ""]) {
    const p = await panel(t, { state: { ...SUPPORT, on: false }, webUrl });
    assert.equal(p.text(), "Off. HireLoop can email you when a job is submitted or needs you.");
    await p.press("email-open");
    assert.match(p.text(), /^HireLoop emails you from support@hire\.example\./);
    assert.equal(p.$("email-open").disabled, false);
    assert.deepEqual(p.opened, []);
  }
});

test("emails that could not be turned on stay off, and the panel says why", async (t) => {
  const p = await panel(t, { state: { ...SUPPORT, on: false } });
  p.live.turnOn = async () => ({ ok: false, error: "HireLoop is down." });
  await p.press("email-open");
  assert.equal(p.$("message").textContent, "HireLoop is down.");
  assert.equal(p.$("email-open").textContent, "Turn On Emails");
  assert.equal(p.$("email-open").disabled, false);
});

test("the card sits right after Connect Your AI and takes no password", async (t) => {
  const { window } = await panel(t);
  const card = window.document.getElementById("connect-ai").nextElementSibling;
  assert.equal(card.id, "email-notifications");
  assert.equal(card.querySelectorAll("input").length, 0);
});

for (const [name, state, line, button] of [
  ["connected", ON, "Connected as sam@gmail.com.", "Manage"],
  ["connected with every email off", { ...ON, on: false }, "Connected as sam@gmail.com, but every email is turned off.", "Manage"],
  ["connected but not for sending", { ...ON, canSend: false }, "Connected as sam@gmail.com, but HireLoop can't send emails from it.", "Manage"],
  ["connected with a failed send", { ...ON, error: "Gmail refused the sign-in." }, "Connected as sam@gmail.com. Last send failed: Gmail refused the sign-in.", "Manage"],
  ["a server that sends the emails itself", SUPPORT, "HireLoop emails you from support@hire.example.", "Manage"],
  ["a server that sends them, not turned on", { ...SUPPORT, on: false }, "Off. HireLoop can email you when a job is submitted or needs you.", "Turn On Emails"],
  ["a server that sends them, every email off, with Gmail kept for codes", { ...ON, ...SUPPORT, connected: true, canSend: false, on: false }, "Every email is off. Your connected Gmail is only for verification codes.", "Turn On Emails"],
  ["a server that sends them, with Gmail kept for codes", { ...ON, ...SUPPORT, connected: true, canSend: false }, "HireLoop emails you from support@hire.example.", "Manage"],
]) {
  test(`${name}: says so`, async (t) => {
    const p = await panel(t, { state });
    assert.equal(p.text(), line);
    assert.equal(p.$("email-open").textContent, button);
    assert.equal(p.$("email-open").hidden, false);
  });
}

test("with no safe web address there is no button, only where to go", async (t) => {
  for (const webUrl of ["", "javascript:alert(1)", "not an address"]) {
    const p = await panel(t, { webUrl });
    assert.equal(p.$("email-open").hidden, true, webUrl);
    assert.match(p.text(), /Connect Gmail in HireLoop's Settings > Notifications\.$/, webUrl);
  }
  const on = await panel(t, { state: ON, webUrl: "" });
  assert.equal(on.text(), "Connected as sam@gmail.com. Manage in HireLoop's Settings > Notifications.");
});

test("a failed read says it could not check, never that Gmail is not connected", async (t) => {
  const p = await panel(t, { state: null });
  assert.equal(p.text(), "Couldn't check your email notifications.");
  assert.equal(p.$("email-open").hidden, true);
  p.live.state = ON;
  await p.focus();
  assert.equal(p.text(), "Connected as sam@gmail.com.");
});

test("coming back to the panel reads the state again", async (t) => {
  const p = await panel(t);
  p.live.state = ON;
  await p.focus();
  assert.equal(p.text(), "Connected as sam@gmail.com.");
  p.live.state = OFF;
  p.window.document.dispatchEvent(new p.window.Event("visibilitychange"));
  await tick();
  assert.equal(p.$("email-open").textContent, "Connect Gmail");
});

test("a switch turned on beside the open panel shows without a click", async (t) => {
  const p = await panel(t, { state: { ...SUPPORT, on: false } });
  assert.equal(p.$("email-open").textContent, "Turn On Emails");
  p.live.state = SUPPORT;
  await p.wait();
  assert.equal(p.text(), "HireLoop emails you from support@hire.example.");
  p.live.state = { ...SUPPORT, on: false };
  await p.wait();
  assert.equal(p.$("email-open").textContent, "Turn On Emails");
});

test("a slow answer is waited for, not asked again", async (t) => {
  const p = await panel(t);
  let land;
  p.live.state = new Promise((resolve) => { land = resolve; });
  await p.wait();
  const asked = p.asks();
  await p.wait();
  assert.equal(p.asks(), asked);
  land(ON);
  await tick();
  assert.equal(p.text(), "Connected as sam@gmail.com.");
});

test("nothing is read while Settings is closed or the person is signed out", async (t) => {
  const p = await panel(t);
  const before = p.asks();
  p.$("home").hidden = true;
  await p.focus();
  await p.wait();
  assert.equal(p.asks(), before);
  p.$("home").hidden = false;
  await p.press("settings");
  assert.equal(p.asks(), before + 1, "opening Settings reads it");
  await p.press("sign-out");
  await p.focus();
  assert.equal(p.asks(), before + 1);
});

test("an answer that lands after a sign-out is dropped, and the address is gone", async (t) => {
  const p = await panel(t, { state: ON });
  let land;
  p.live.state = new Promise((resolve) => { land = resolve; });
  await p.focus();
  await p.press("sign-out");
  assert.equal(p.text(), "");
  land(ON);
  await tick();
  assert.equal(p.text(), "");
  assert.equal(p.$("email-open").hidden, true);
});

const PANEL = "chrome-extension://me/src/popup/popup.html";
const ME = sampleData();
const ROUTE = `/applicants/${ME.applicant_id}/gmail`;
const GMAIL = {
  connected: true, oauth_available: true, method: "oauth", address: "sam@gmail.com", notify_submitted: true, notify_needs_input: false, notify_errors: false,
  last_sent_at: "2026-12-30T12:00:00Z", last_error: null, read_replies: true, read_error: "secret", read_codes: true, can_send: true, notices_from: null,
};

function background({ gmail = GMAIL, profile = {}, status = 200 } = {}) {
  const calls = [];
  const saved = [];
  const send = worker(async (address, init = {}) => {
    const { pathname } = new URL(address);
    calls.push(`${init.method || "GET"} ${pathname}`);
    if (init.method === "PATCH") saved.push(JSON.parse(init.body));
    if (pathname === "/autofill/me") return new Response(JSON.stringify(ME));
    if (pathname === ROUTE) return new Response(JSON.stringify(typeof gmail === "function" ? await gmail() : gmail), { status });
    if (pathname === `/applicants/${ME.applicant_id}/profile`) return new Response(JSON.stringify(profile));
    return new Response("{}", { status: 404 });
  });
  return { send, calls, saved, ask: () => send({ type: "emailNotifications" }, 1, PANEL, { tab: undefined }) };
}

test("the background hands the panel only what the card shows", async () => {
  assert.deepEqual(plain(await background().ask()), { ok: true, data: ON });
  const none = { ...GMAIL, notify_submitted: false };
  assert.equal((await background({ gmail: none }).ask()).data.on, false);
});

test("on a server that sends the emails itself, the switches come from the profile", async () => {
  const gmail = { ...GMAIL, connected: false, address: null, notices_from: "support@hire.example" };
  const off = background({ gmail, profile: { notify_submitted: false, notify_needs_input: false, notify_errors: false, phone_number: "1" } });
  assert.deepEqual(plain(await off.ask()).data, { ...SUPPORT, on: false });
  assert.equal((await background({ gmail, profile: { notify_errors: true } }).ask()).data.on, true);
});

test("a refused read is an error, not a state", async () => {
  assert.equal((await background({ status: 500 }).ask()).ok, false);
});

test("an answer from before a sign-out never reaches the panel", async () => {
  let land;
  const w = background({ gmail: () => new Promise((resolve) => { land = resolve; }) });
  const asked = w.ask();
  for (let i = 0; i < 50 && !land; i += 1) await tick();
  assert.ok(land, "the state was asked for");
  await w.send({ type: "signOut" }, 1, PANEL, { tab: undefined });
  land(GMAIL);
  assert.equal((await asked).ok, false);
});

test("turning the emails on saves the three switches and nothing else", async () => {
  const w = background();
  assert.equal((await w.send({ type: "turnOnEmails" }, 1, PANEL, { tab: undefined })).ok, true);
  assert.deepEqual(w.saved, [{ notify_submitted: true, notify_needs_input: true, notify_errors: true }]);
  assert.ok(w.calls.includes(`PATCH /applicants/${ME.applicant_id}/profile`));
});

test("a page cannot ask for it or turn it on", async () => {
  const w = background();
  for (const type of ["emailNotifications", "turnOnEmails"]) {
    const reply = await w.send({ type });
    assert.equal(reply.ok, false);
    assert.match(reply.error, /Not allowed from a page/);
  }
  assert.deepEqual(w.calls, []);
});
