"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const src = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = () => new Promise((r) => setTimeout(r, 10));
const opened = [];
test.after(() => { for (const window of opened) window.close(); });
const LIVE = "https://api.gethireloop.me";
const SITE = "https://gethireloop.me";
const OUT = { apiUrl: "", webUrl: "", email: "", connected: false, signedIn: false };

async function open(status, { granted = true, kept = {} } = {}) {
  const dom = new JSDOM(src("src/popup/popup.html").replace(/<script[^>]*><\/script>/g, ""), { runScripts: "outside-only" });
  const { window } = dom;
  opened.push(window);
  const calls = { sent: [], asked: [] };
  const listeners = [];
  let now = status;
  const answer = (message) => {
    if (message.type === "connect") return { ok: true, data: { ...OUT, apiUrl: message.apiUrl, webUrl: message.apiUrl === LIVE ? SITE : "", connected: true } };
    if (message.type === "disconnect") return { ok: true, data: OUT };
    return { ok: true, data: message.type === "status" ? now : false };
  };
  window.chrome = {
    runtime: {
      id: "me",
      getManifest: () => ({ version: "1.0.0" }),
      onMessage: { addListener() {} },
      sendMessage: (message, done) => { calls.sent.push(message); done(answer(message)); },
    },
    storage: { local: { get: async () => kept, set: async (more) => { Object.assign(kept, more); } }, onChanged: { addListener: (listener) => listeners.push(listener) } },
    permissions: { request: async ({ origins }) => { calls.asked.push(...origins); return granted; } },
  };
  let onPage;
  window.takeSidebar = (options) => { onPage = options.page; };
  window.eval("window.sidebar = (options) => { takeSidebar(options); return () => {}; };");
  window.eval(src("src/shared/server.js"));
  window.eval(src("src/popup/connect-prompt.js"));
  window.eval(src("src/popup/popup.js"));
  await tick();
  const $ = (id) => window.document.getElementById(id);
  return {
    $, calls, onPage,
    shown: () => ["connect", "server", "sign-in", "ready"].filter((id) => !$(id).hidden),
    connects: () => calls.sent.filter((m) => m.type === "connect").map((m) => m.apiUrl),
    becomes: async (next, area, changes) => {
      now = next;
      for (const listener of listeners) listener(changes, area);
      await tick();
    },
    press: async (id) => { $(id).click(); await tick(); },
    submit: async (address) => {
      $("api-url").value = address;
      $("connect-form").dispatchEvent(new window.Event("submit", { cancelable: true }));
      await tick();
    },
  };
}

test("a new install connects to the live server with one press", async () => {
  const panel = await open(OUT);
  assert.deepEqual(panel.shown(), ["connect"]);
  assert.deepEqual(panel.connects(), [], "nothing is contacted before the press");
  await panel.press("connect-live");
  assert.deepEqual(panel.calls.asked, ["https://api.gethireloop.me/*", "https://gethireloop.me/*"], "the site too, so it sees the extension");
  assert.deepEqual(panel.connects(), [LIVE]);
  assert.deepEqual(panel.shown(), ["sign-in"]);
});

test("a refused permission connects to nothing", async () => {
  const panel = await open(OUT, { granted: false });
  await panel.press("connect-live");
  assert.deepEqual(panel.connects(), []);
  assert.deepEqual(panel.shown(), ["connect"]);
  assert.equal(panel.$("message").className, "error");
});

test("Settings holds the self-hosted server's address", async () => {
  const panel = await open(OUT);
  await panel.press("server-settings");
  assert.deepEqual(panel.shown(), ["server"]);
  assert.equal(panel.$("api-url").value, "");
  await panel.press("server-settings");
  assert.deepEqual(panel.shown(), ["connect"]);
  await panel.press("server-settings");
  await panel.submit("localhost:8000");
  assert.deepEqual(panel.calls.asked, ["http://localhost/*"]);
  assert.deepEqual(panel.connects(), ["http://localhost:8000"]);
  assert.deepEqual(panel.shown(), ["sign-in"]);
  assert.equal(panel.$("server-settings").hidden, true);
});

test("a saved self-hosted server that lost its permission is never swapped for the live one", async () => {
  const panel = await open({ ...OUT, apiUrl: "https://jobs.example.test" });
  assert.deepEqual(panel.shown(), ["server"]);
  assert.equal(panel.$("api-url").value, "https://jobs.example.test");
});

for (const [name, status, id] of [
  ["the sign-in screen", { ...OUT, apiUrl: LIVE, connected: true }, "change-server"],
  ["Settings once signed in", { ...OUT, apiUrl: LIVE, connected: true, signedIn: true }, "change-server-home"],
]) {
  test(`Change on ${name} forgets the server and opens the address form`, async () => {
    const panel = await open(status);
    await panel.press(id);
    assert.ok(panel.calls.sent.some((m) => m.type === "disconnect"));
    assert.deepEqual(panel.shown(), ["server"]);
  });
}

const SIGNED_OUT = { ...OUT, apiUrl: LIVE, webUrl: SITE, connected: true };
const OWN = { ...SIGNED_OUT, apiUrl: "https://jobs.example.test", webUrl: "https://jobs.example.test" };
const signIns = (panel) => panel.calls.sent.filter((m) => m.type === "browserSignIn").length;

test("Connect on the live server opens the website's sign-in in the same press", async () => {
  const panel = await open(OUT);
  await panel.press("connect-live");
  assert.equal(signIns(panel), 1);
  assert.match(panel.$("message").textContent, /page that opened/);
});

test("connecting to your own server opens no website", async () => {
  const panel = await open(OUT);
  await panel.press("server-settings");
  await panel.submit("localhost:8000");
  assert.equal(signIns(panel), 0);
  assert.equal(panel.$("sign-in-here").hidden, false);
});

test("the live server's sign-in is one button to the website", async () => {
  const panel = await open(SIGNED_OUT);
  assert.equal(panel.$("website-sign-in").hidden, false);
  assert.equal(panel.$("sign-in-here").hidden, true);
  await panel.press("browser-sign-in");
  assert.deepEqual(panel.calls.asked, ["https://gethireloop.me/*"]);
  assert.equal(signIns(panel), 1);
});

test("your own server asks for its email and password, and nothing else", async () => {
  const panel = await open(OWN);
  assert.equal(panel.$("sign-in-here").hidden, false);
  assert.equal(panel.$("website-sign-in").hidden, true);
  assert.doesNotMatch(panel.$("sign-in").textContent, /Google/);
});

test("the panel opens up once the website signs in, though the email was already saved", async () => {
  const before = { ...SIGNED_OUT, email: "maya@example.test" };
  const panel = await open(before);
  await panel.becomes({ ...before, signedIn: true }, "session", { accessToken: { newValue: "t" } });
  assert.deepEqual(panel.shown(), ["ready"]);
});

test("the password leaves its box as soon as Sign In is pressed", async () => {
  const panel = await open({ ...OUT, apiUrl: "http://localhost:8000", connected: true });
  panel.$("email").value = "sam@example.com";
  panel.$("password").value = "a password";
  panel.$("sign-in-form").dispatchEvent(new (panel.$("password").ownerDocument.defaultView.Event)("submit", { cancelable: true }));
  assert.equal(panel.$("password").value, "");
  assert.equal(panel.calls.sent.find((m) => m.type === "signIn").password, "a password");
});

test("Settings keeps each choice, on until turned off", async () => {
  const kept = { workdaySkills: false };
  const panel = await open(OUT, { kept });
  assert.deepEqual(["answer-on-fill", "overwrite-site", "tick-agreements", "never-worked-here", "workday-skills"].map((id) => panel.$(id).checked), [true, true, true, true, false]);
  assert.deepEqual([...panel.$("appearance").options].map((o) => o.textContent), ["System", "Light", "Dark"]);
  assert.equal(panel.$("appearance").value, "system");
  assert.equal((await open(OUT, { kept: { appearance: "website" } })).$("appearance").value, "system");
  await panel.press("tick-agreements");
  assert.equal(kept.tickAgreements, false);
  await panel.press("overwrite-site");
  assert.equal(kept.overwriteSite, false);
  panel.$("appearance").value = "dark";
  panel.$("appearance").dispatchEvent(new (panel.$("appearance").ownerDocument.defaultView.Event)("change"));
  assert.equal(kept.appearance, "dark");
  for (const gone of ["auto-track", "auto-draft"]) assert.equal(panel.$(gone), null);
});

test("the Workday settings show only beside a Workday page", async () => {
  const panel = await open(OUT);
  for (const [address, hidden] of [
    ["https://acme.wd1.myworkdayjobs.com/en-US/jobs/job/x", false], ["https://boards.greenhouse.io/acme", true], ["https://notmyworkdayjobs.com/", true], [undefined, true],
  ]) {
    panel.onPage(address);
    assert.equal(panel.$("workday-settings").hidden, hidden, String(address));
  }
});

test("signing in asks for the website too, and Settings links to Auto Apply with no job site switch", async () => {
  const at = { ...OUT, apiUrl: "http://localhost:8000", webUrl: "http://127.0.0.1:3000", connected: true };
  const panel = await open(at);
  panel.$("sign-in-form").dispatchEvent(new (panel.$("sign-in-form").ownerDocument.defaultView.Event)("submit", { cancelable: true }));
  await tick();
  assert.deepEqual(panel.calls.asked, ["http://127.0.0.1/*"]);
  assert.ok(panel.calls.sent.some((m) => m.type === "signIn"));
  const ready = await open({ ...at, signedIn: true });
  assert.equal(ready.$("auto-apply-link").href, "http://127.0.0.1:3000/auto-apply");
  assert.equal(ready.$("auto-apply-link").hidden, false);
  assert.doesNotMatch(ready.$("ready").textContent, /every job site/i);
});
