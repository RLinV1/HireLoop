"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const src = (p) => fs.readFileSync(path.join(__dirname, "..", p), "utf8");
const tick = () => new Promise((r) => setTimeout(r, 10));
const LIVE = "https://api.gethireloop.me";
const OUT = { apiUrl: "", webUrl: "", email: "", connected: false, signedIn: false };

async function open(status, { granted = true, ways = ["password"] } = {}) {
  const dom = new JSDOM(src("src/popup/popup.html").replace(/<script[^>]*><\/script>/g, ""), { runScripts: "outside-only" });
  const { window } = dom;
  const calls = { sent: [], asked: [] };
  const answer = (message) => {
    if (message.type === "connect") return { ok: true, data: { ...OUT, apiUrl: message.apiUrl, connected: true } };
    if (message.type === "signInWays") return { ok: true, data: ways };
    if (message.type === "disconnect") return { ok: true, data: OUT };
    return { ok: true, data: message.type === "status" ? status : false };
  };
  window.chrome = {
    runtime: {
      id: "me",
      getManifest: () => ({ version: "1.0.0" }),
      onMessage: { addListener() {} },
      sendMessage: (message, done) => { calls.sent.push(message); done(answer(message)); },
    },
    storage: { local: { get: async () => ({}), set: async () => {} }, onChanged: { addListener() {} } },
    permissions: { request: async ({ origins }) => { calls.asked.push(...origins); return granted; } },
  };
  window.eval("window.sidebar = () => () => {};");
  window.eval(src("src/shared/server.js"));
  window.eval(src("src/popup/popup.js"));
  await tick();
  const $ = (id) => window.document.getElementById(id);
  return {
    $, calls,
    shown: () => ["connect", "server", "sign-in", "ready"].filter((id) => !$(id).hidden),
    connects: () => calls.sent.filter((m) => m.type === "connect").map((m) => m.apiUrl),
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

test("Continue with Google shows only where the server has it, and signs in on the website", async () => {
  const status = { ...OUT, apiUrl: LIVE, webUrl: "https://gethireloop.me", connected: true };
  assert.equal((await open(status)).$("google-sign-in").hidden, true);
  const panel = await open(status, { ways: ["password", "google"] });
  assert.equal(panel.$("google-sign-in").hidden, false);
  await panel.press("google-button");
  assert.deepEqual(panel.calls.asked, ["https://gethireloop.me/*"]);
  assert.equal(panel.calls.sent.filter((m) => m.type === "browserSignIn").length, 1);
});
