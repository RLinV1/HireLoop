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

async function panel(t, { found, stale = false }) {
  const dom = new JSDOM(src("popup/popup.html").replace(/<script[^>]*><\/script>/g, ""), { runScripts: "outside-only" });
  t.after(() => dom.window.close());
  const { window } = dom;
  const opened = [];
  const data = { status: { apiUrl: "", webUrl: "" }, newVersion: found, stale };
  window.chrome = {
    runtime: {
      id: "me", getManifest: () => ({ version: "0.19.0" }), onMessage: { addListener() {} },
      sendMessage: ({ type }, done) => done({ ok: true, data: data[type] ?? false }),
    },
    storage: { local: { get: async () => ({}), set: async () => {} }, onChanged: { addListener() {} } },
    tabs: { query: async () => [], create: async ({ url }) => { opened.push(url); } },
  };
  window.eval("window.sidebar = () => () => {};");
  for (const file of ["shared/server.js", "popup/connect-prompt.js", "popup/popup.js"]) window.eval(src(file));
  await tick();
  const $ = (id) => window.document.getElementById(id);
  return { $, opened, shows: () => !$("new-version").hidden };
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
