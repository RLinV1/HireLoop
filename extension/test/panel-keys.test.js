"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const src = (file) => fs.readFileSync(path.join(__dirname, "..", "src", file), "utf8");
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));
const plain = (value) => JSON.parse(JSON.stringify(value));

async function panel(t, { framed = false, ownTab = null, windowId = 1 } = {}) {
  const html = src("popup/popup.html").replace(/<script[^>]*><\/script>/g, "");
  const dom = new JSDOM(framed ? "<iframe></iframe>" : html, { runScripts: "outside-only", pretendToBeVisual: true });
  const window = framed ? dom.window.document.querySelector("iframe").contentWindow : dom.window;
  const closers = [window, dom.window].map((one) => one.close.bind(one));
  t.after(() => { for (const close of closers) close(); });
  if (framed) {
    window.document.write(html);
    window.document.close();
  }
  const told = [];
  const hear = [];
  let closed = 0;
  window.close = () => { closed += 1; };
  window.chrome = {
    runtime: {
      id: "me", getManifest: () => ({ version: "1.0.0" }), onMessage: { addListener: (fn) => hear.push(fn) },
      sendMessage: (message, done) => done({ ok: true, data: message.type === "status" ? { apiUrl: "https://a.test", webUrl: "", connected: true, signedIn: false } : false }),
    },
    storage: { local: { get: async () => ({}), set: async () => {} }, onChanged: { addListener() {} } },
    permissions: { request: async () => true },
    windows: { getCurrent: async () => ({ id: windowId }) },
    tabs: {
      query: async () => [], getCurrent: async () => (framed ? { id: 7 } : ownTab),
      sendMessage: async (tabId, message, options) => { told.push({ tabId, message, options }); },
    },
  };
  window.eval("window.sidebar = () => () => {};");
  for (const file of ["shared/server.js", "popup/connect-prompt.js", "popup/popup.js"]) window.eval(src(file));
  await tick();
  return {
    told: () => plain(told),
    closed: () => closed,
    press: async (key, init = {}) => {
      window.document.getElementById("settings").dispatchEvent(new window.KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, ...init }));
      await tick();
    },
    toggle: async (sender = { id: "me" }, message = { type: "togglePanel", windowId: 1 }) => {
      for (const fn of hear) fn(message, sender);
      await tick();
    },
  };
}

test("Escape in the panel on the page folds it and gives the page its cursor back", async (t) => {
  const p = await panel(t, { framed: true });
  await p.press("a");
  await p.press("Escape", { isComposing: true });
  assert.deepEqual(p.told(), []);
  await p.press("Escape");
  assert.deepEqual(p.told(), [{ tabId: 7, message: { type: "pagePanel", open: false, keyboard: true, back: true }, options: { frameId: 0 } }]);
});

test("Escape in Chrome's side panel does nothing", async (t) => {
  const p = await panel(t);
  await p.press("Escape");
  assert.deepEqual(p.told(), []);
  assert.equal(p.closed(), 0);
});

test("the shortcut closes the open side panel of its own window only", async (t) => {
  const p = await panel(t);
  await p.toggle({ id: "other" });
  await p.toggle({ id: "me", tab: { id: 3 } });
  await p.toggle({ id: "me" }, { type: "togglePanel", windowId: 2 });
  assert.equal(p.closed(), 0);
  await p.toggle();
  assert.equal(p.closed(), 1);
});

test("the shortcut never closes HireLoop opened as a tab", async (t) => {
  const p = await panel(t, { ownTab: { id: 9 } });
  await p.toggle();
  assert.equal(p.closed(), 0);
});
