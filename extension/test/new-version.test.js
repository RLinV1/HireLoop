"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");
const { worker } = require("./helpers.js");

const src = (file) => fs.readFileSync(path.join(__dirname, "..", "src", file), "utf8");
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));
const WEB = "https://hire.example";
const PANEL = "chrome-extension://me/src/popup/popup.html";

function ask(said, { webUrl = WEB, from = PANEL, status = 200 } = {}) {
  const calls = [];
  const send = worker(async (address, init) => {
    calls.push([String(address), init.credentials]);
    if (said instanceof Error) throw said;
    return new Response(JSON.stringify(said), { status });
  }, { local: { webUrl } });
  return send({ type: "newVersion" }, 1, from, { tab: undefined }).then((reply) => ({ reply: JSON.parse(JSON.stringify(reply)), calls }));
}

test("a newer version comes with the page that explains the update", async () => {
  const { reply, calls } = await ask({ version: "0.10.0" });
  assert.deepEqual(reply, { ok: true, data: { version: "0.10.0", url: `${WEB}/extension-setup#download` } });
  assert.deepEqual(calls, [[`${WEB}/api/extension-version`, "omit"]]);
});

test("the same version, odd words, an older server or no answer say nothing", async () => {
  for (const said of [{ version: "0.0.0" }, { version: "9.9.9 <b>" }, { version: 9 }, {}, null, new Error("down")]) {
    const { reply } = await ask(said);
    assert.deepEqual(reply, { ok: true, data: null }, JSON.stringify(said));
  }
  assert.equal((await ask({ version: "9.0.0" }, { status: 404 })).reply.data, null);
});

test("with no website address nothing is asked, and a page cannot ask", async () => {
  const none = await ask({ version: "9.0.0" }, { webUrl: "" });
  assert.equal(none.reply.data, null);
  assert.deepEqual(none.calls, []);
  const page = await ask({ version: "9.0.0" }, { from: "https://jobs.example/apply" });
  assert.equal(page.reply.ok, false);
  assert.deepEqual(page.calls, []);
});

function installed({ fromStore = true } = {}) {
  const on = {};
  const told = [];
  const calls = [];
  const listen = (name) => ({ addListener: (f) => { on[name] = f; } });
  let handler;
  const send = worker(async (address) => { calls.push(String(address)); return new Response(JSON.stringify({ version: "0.0.0" })); }, {
    local: { webUrl: WEB },
    chromeExtra: { runtime: {
      id: "me", getManifest: () => ({ version: "0.20.0", ...(fromStore ? { update_url: "https://clients2.google.com/service/update2/crx" } : {}) }),
      getURL: (file) => `chrome-extension://me/${file}`, sendMessage: async (message) => { told.push(message.type); },
      onMessage: { addListener: (f) => { handler = f; } }, onStartup: { addListener() {} },
      onInstalled: listen("installed"), onUpdateAvailable: listen("waiting"),
    } },
  });
  assert.ok(send);
  const ask = () => new Promise((done) => handler({ type: "newVersion" }, { id: "me", url: PANEL }, done)).then((reply) => JSON.parse(JSON.stringify(reply.data)));
  return { on, told, calls, ask };
}

test("a Chrome Web Store install says when Chrome has an update waiting, without asking anyone", async () => {
  const w = installed();
  assert.equal(await w.ask(), null);
  await w.on.waiting({ version: "0.21.0" });
  assert.deepEqual(await w.ask(), { version: "0.21.0", waiting: true });
  assert.ok(w.told.includes("updateReady"), "an open panel hears of it");
  assert.deepEqual(w.calls, []);
});

test("after an update the panel says so once, and a reload of the same version says nothing", async () => {
  for (const fromStore of [true, false]) {
    const w = installed({ fromStore });
    await w.on.installed({ reason: "update", previousVersion: "0.20.0" });
    await tick();
    assert.equal(await w.ask(), null);
    await w.on.installed({ reason: "install" });
    await tick();
    assert.equal(await w.ask(), null);
    await w.on.installed({ reason: "update", previousVersion: "0.19.0" });
    await tick();
    assert.deepEqual(await w.ask(), { version: "0.20.0", updated: true });
    assert.equal(await w.ask(), null);
  }
});

async function panel(t, { found, stale = false }) {
  const dom = new JSDOM(src("popup/popup.html").replace(/<script[^>]*><\/script>/g, ""), { runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  const opened = [];
  const sent = [];
  let hear = [];
  const data = { status: { apiUrl: "", webUrl: "" }, newVersion: found, stale };
  window.chrome = {
    runtime: {
      id: "me", getManifest: () => ({ version: "0.19.0" }), onMessage: { addListener: (f) => hear.push(f) },
      sendMessage: ({ type }, done) => { sent.push(type); done({ ok: true, data: data[type] ?? false }); },
    },
    storage: { local: { get: async () => ({}), set: async () => {} }, onChanged: { addListener() {} } },
    tabs: { query: async () => [], create: async ({ url }) => { opened.push(url); } },
  };
  window.eval("window.sidebar = () => () => {};");
  for (const file of ["shared/server.js", "popup/connect-prompt.js", "popup/popup.js"]) window.eval(src(file));
  await tick();
  const $ = (id) => window.document.getElementById(id);
  const tell = async (type, newVersion) => { data.newVersion = newVersion; hear.forEach((f) => f({ type }, { id: "me" })); await tick(); };
  return { $, opened, sent, tell, shows: () => !$("new-version").hidden };
}

const FOUND = { version: "0.20.0", url: `${WEB}/extension-setup#download` };

test("the panel names both versions, and its button opens the update page", async (t) => {
  const p = await panel(t, { found: FOUND });
  assert.equal(p.shows(), true);
  assert.equal(p.$("new-version-line").textContent, "HireLoop 0.20.0 is out. You have 0.19.0.");
  p.$("get-update").click();
  assert.deepEqual(p.opened, [FOUND.url]);
});

test("the panel says nothing when up to date, or when a restart finishes the update", async (t) => {
  assert.equal((await panel(t, { found: null })).shows(), false);
  const p = await panel(t, { found: FOUND, stale: true });
  assert.equal(p.$("restart").hidden, false);
  assert.equal(p.shows(), false);
});

test("a waiting store update is offered in the panel, even one already open, and Update Now restarts HireLoop", async (t) => {
  const p = await panel(t, { found: null });
  assert.equal(p.shows(), false);
  await p.tell("updateReady", { version: "0.21.0", waiting: true });
  assert.equal(p.shows(), true);
  assert.equal(p.$("new-version-line").textContent, "HireLoop 0.21.0 is ready. You have 0.19.0. Updating closes this panel.");
  assert.equal(p.$("get-update").textContent, "Update Now");
  p.$("get-update").click();
  assert.ok(p.sent.includes("restart"));
  assert.deepEqual(p.opened, []);
});

test("a finished update is one line with no button", async (t) => {
  const p = await panel(t, { found: { version: "0.20.0", updated: true } });
  assert.equal(p.$("new-version-line").textContent, "HireLoop was updated to 0.20.0.");
  assert.equal(p.$("get-update").hidden, true);
});
