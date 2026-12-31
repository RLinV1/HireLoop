"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const { sampleData, worker } = require("./helpers.js");

const src = (file) => fs.readFileSync(path.join(__dirname, "..", "src", file), "utf8");
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

const WEB = "https://hire.example";
const GOOGLE = `popup ${WEB}/settings/notifications?turn_on=codes`;

async function panel(t, { codes = "off", webUrl = WEB, set } = {}) {
  const dom = new JSDOM(src("popup/popup.html").replace(/<script[^>]*><\/script>/g, ""), { runScripts: "outside-only", pretendToBeVisual: true });
  t.after(() => dom.window.close());
  const { window } = dom;
  const sent = [];
  const opened = [];
  const live = { codes, signedIn: true, set: set || (async (on) => ({ ok: true, data: on ? "google" : "off" })) };
  const answer = async ({ type, on }) => {
    if (type === "signOut") live.signedIn = false;
    if (type === "status" || type === "signOut") return { ok: true, data: { apiUrl: "https://a.test", webUrl, connected: true, signedIn: live.signedIn } };
    if (type === "setGmailCodes") return live.set(on);
    if (type !== "gmailCodes") return { ok: true, data: false };
    const now = await live.codes;
    return now === undefined ? { ok: false, error: "HireLoop is down." } : { ok: true, data: now };
  };
  window.chrome = {
    runtime: {
      id: "me", getManifest: () => ({ version: "1.0.0" }), onMessage: { addListener() {} },
      sendMessage: (message, done) => { sent.push(message); answer(message).then(done); },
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
    window, $, opened, live,
    saves: () => sent.filter(({ type }) => type === "setGmailCodes").map(({ on }) => on),
    asks: () => sent.filter(({ type }) => type === "gmailCodes").length,
    press: async (id) => { $(id).click(); await tick(); },
    focus: async () => { window.dispatchEvent(new window.Event("focus")); await tick(); },
    wait: async () => { for (const run of later.splice(0)) run(); await tick(); },
  };
}

test("the box shows what the website's switch says", async (t) => {
  for (const [codes, checked] of [["on", true], ["off", false]]) {
    const p = await panel(t, { codes });
    assert.equal(p.$("codes-setting").hidden, false);
    assert.equal(p.$("fill-codes").checked, checked);
    assert.equal(p.$("fill-codes").disabled, false);
  }
});

test("the setting is hidden where the server does not offer it or cannot be read", async (t) => {
  for (const codes of [null, undefined]) {
    const p = await panel(t, { codes: Promise.resolve(codes) });
    assert.equal(p.$("codes-setting").hidden, true);
    assert.equal(p.$("fill-codes").disabled, true);
  }
});

test("turning it on opens Google in a small window, and the box is on once Google agreed", async (t) => {
  const p = await panel(t);
  await p.press("fill-codes");
  assert.deepEqual(p.saves(), [true]);
  assert.deepEqual(p.opened, [GOOGLE]);
  assert.equal(p.$("fill-codes").checked, false, "not on before Google agrees");
  assert.match(p.$("message").textContent, /Google/);
  p.live.codes = "on";
  await p.wait();
  assert.equal(p.$("fill-codes").checked, true);
  assert.equal(p.$("message").textContent, "");
});

test("where Gmail may already be read, it turns on in the panel and opens nothing", async (t) => {
  const p = await panel(t, { set: async () => ({ ok: true, data: "on" }) });
  await p.press("fill-codes");
  assert.equal(p.$("fill-codes").checked, true);
  assert.deepEqual(p.opened, []);
});

test("turning it off is saved in the panel", async (t) => {
  const p = await panel(t, { codes: "on" });
  await p.press("fill-codes");
  assert.deepEqual(p.saves(), [false]);
  assert.equal(p.$("fill-codes").checked, false);
  assert.deepEqual(p.opened, []);
});

test("a refused change puts the box back and says why", async (t) => {
  const p = await panel(t, { codes: "on", set: async () => ({ ok: false, error: "HireLoop is down." }) });
  await p.press("fill-codes");
  assert.equal(p.$("fill-codes").checked, true);
  assert.equal(p.$("fill-codes").disabled, false);
  assert.equal(p.$("message").textContent, "HireLoop is down.");
});

test("with no safe web address nothing opens, and the panel says where to go", async (t) => {
  for (const webUrl of ["", "javascript:alert(1)", "not an address"]) {
    const p = await panel(t, { webUrl });
    await p.press("fill-codes");
    assert.deepEqual(p.opened, [], webUrl);
    assert.match(p.$("message").textContent, /Settings > Notifications/, webUrl);
    assert.equal(p.$("fill-codes").checked, false);
  }
});

test("a change made on the website shows without a click", async (t) => {
  const p = await panel(t);
  p.live.codes = "on";
  await p.wait();
  assert.equal(p.$("fill-codes").checked, true);
  p.live.codes = "off";
  await p.focus();
  assert.equal(p.$("fill-codes").checked, false);
});

test("a read that started before a press never overwrites it", async (t) => {
  const p = await panel(t, { codes: "on" });
  let land;
  p.live.codes = new Promise((resolve) => { land = resolve; });
  await p.wait();
  await p.press("fill-codes");
  land("on");
  await tick();
  assert.equal(p.$("fill-codes").checked, false);
});

test("nothing is read while Settings is closed or the person is signed out", async (t) => {
  const p = await panel(t);
  const before = p.asks();
  p.$("home").hidden = true;
  await p.focus();
  await p.wait();
  assert.equal(p.asks(), before);
  p.$("home").hidden = false;
  await p.press("sign-out");
  assert.equal(p.$("codes-setting").hidden, true);
  const after = p.asks();
  await p.focus();
  assert.equal(p.asks(), after);
});

test("the setting asks for no password", async (t) => {
  const p = await panel(t);
  assert.deepEqual([...p.$("codes-setting").querySelectorAll("input")].map(({ type }) => type), ["checkbox"]);
});

const PANEL = "chrome-extension://me/src/popup/popup.html";
const ME = sampleData();
const ROUTE = `/applicants/${ME.applicant_id}/gmail`;

function background({ status = 200, read_codes = true } = {}) {
  const calls = [];
  const send = worker(async (address, init = {}) => {
    const { pathname } = new URL(address);
    calls.push(`${init.method || "GET"} ${pathname}${init.body ? ` ${init.body}` : ""}`);
    if (pathname === "/autofill/me") return new Response(JSON.stringify(ME));
    if (pathname === ROUTE) return new Response(JSON.stringify(status === 200 ? { read_codes, address: "sam@gmail.com" } : { detail: "No." }), { status });
    return new Response("{}", { status: 404 });
  });
  return { send, calls, set: (on) => send({ type: "setGmailCodes", on }, 1, PANEL, { tab: undefined }) };
}

test("the background saves the switch and hands back only its state", async () => {
  const on = background();
  const reply = await on.set(true);
  assert.equal(reply.data, "on");
  assert.ok(on.calls.includes(`PATCH ${ROUTE} {"read_codes":true}`));
  assert.equal((await background({ read_codes: false }).set(false)).data, "off");
});

test("Google is the next step where the server needs its consent", async () => {
  for (const status of [404, 409]) assert.equal((await background({ status }).set(true)).data, "google");
  assert.equal((await background({ status: 500 }).set(true)).ok, false);
  assert.equal((await background({ status: 409 }).set(false)).ok, false);
});

test("a page cannot change it", async () => {
  const w = background();
  const reply = await w.send({ type: "setGmailCodes", on: true });
  assert.equal(reply.ok, false);
  assert.match(reply.error, /Not allowed from a page/);
  assert.deepEqual(w.calls, []);
});
