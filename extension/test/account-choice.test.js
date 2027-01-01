"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const src = (file) => fs.readFileSync(path.join(__dirname, "..", "src", file), "utf8");
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

async function panel(t, live) {
  const dom = new JSDOM(src("popup/popup.html").replace(/<script[^>]*><\/script>/g, ""), { runScripts: "outside-only", pretendToBeVisual: true });
  t.after(() => dom.window.close());
  const { window } = dom;
  const saves = [];
  const answer = (message) => {
    if (message.type === "status") return { ok: true, data: { apiUrl: "https://a.test", webUrl: "", connected: true, signedIn: true } };
    if (message.type === "accountChoice") return live.down ? { ok: false, error: "HireLoop is down." } : { ok: true, data: live.on };
    if (message.type !== "setAccountChoice") return { ok: true, data: false };
    saves.push(message.on);
    if (live.down) return { ok: false, error: "HireLoop is down." };
    live.on = message.on;
    return { ok: true, data: live.on };
  };
  window.chrome = {
    runtime: { id: "me", getManifest: () => ({ version: "1.0.0" }), onMessage: { addListener() {} }, sendMessage: (message, done) => done(answer(message)) },
    storage: { local: { get: async () => ({}), set: async () => {} }, onChanged: { addListener() {} } },
    permissions: { request: async () => true },
    tabs: { query: async () => [] },
  };
  window.eval("window.sidebar = () => () => {};");
  for (const file of ["shared/server.js", "popup/connect-prompt.js", "popup/popup.js"]) window.eval(src(file));
  await tick();
  const $ = (id) => window.document.getElementById(id);
  return { $, saves, press: async () => { $("create-accounts").click(); await tick(); } };
}

test("Settings shows the saved choice, and a tick saves it", async (t) => {
  const p = await panel(t, { on: true });
  assert.equal(p.$("create-accounts").checked, true);
  assert.equal(p.$("create-accounts").disabled, false);
  await p.press();
  assert.deepEqual(p.saves, [false]);
  assert.equal(p.$("create-accounts").checked, false);
});

test("a save that fails puts the tick back and says so", async (t) => {
  const live = { on: true };
  const p = await panel(t, live);
  live.down = true;
  await p.press();
  assert.equal(p.$("create-accounts").checked, true);
  assert.match(p.$("message").textContent, /HireLoop is down/);
});

test("a choice that can't be read isn't shown, and can't be changed", async (t) => {
  const p = await panel(t, { on: true, down: true });
  assert.equal(p.$("account-settings").hidden, true);
  assert.equal(p.$("create-accounts").disabled, true);
});

test("an older server without the setting hides it", async (t) => {
  const p = await panel(t, { on: null });
  assert.equal(p.$("account-settings").hidden, true);
});

test("it sits in one box with the other fill choices", async (t) => {
  const p = await panel(t, { on: true });
  const box = p.$("create-accounts").closest(".tracking");
  assert.deepEqual([...box.querySelectorAll("input")].map(({ id }) => id), ["create-accounts", "answer-on-fill", "overwrite-site", "tick-agreements"]);
});
