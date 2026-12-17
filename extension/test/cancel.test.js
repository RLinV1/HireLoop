"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { load } = require("./helpers.js");
const panel = require("../src/content/panel.js");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function drawn(view) {
  const doc = load("greenhouse-like.html").window.document;
  let set;
  const shadow = panel.render(doc, { results: [], onBusy: (fn) => { set = fn; }, ...view });
  return { doc, shadow, set, cancel: shadow.querySelector(".foot .quiet"), main: shadow.querySelector(".foot button.primary") };
}

test("Cancel is hidden for the first 5 seconds of a fill, then appears beside the grey button", async () => {
  const { doc, set, cancel, main } = drawn({ onCancel() {} });
  set({ since: Date.now() });
  await tick(20);
  assert.equal(cancel.hidden, true);
  assert.equal(main.textContent, "Filling…");
  set({ since: Date.now() - 6000 });
  await tick(20);
  assert.equal(cancel.hidden, false);
  assert.equal(main.disabled, true);
  set(null);
  assert.equal(cancel.hidden, true);
  assert.equal(main.disabled, false);
  panel.remove(doc);
});

test("pressing Cancel asks the page to stop and the button reads Stopping… until the page says it stopped", async () => {
  let stops = 0;
  const { doc, set, cancel, main } = drawn({ onCancel: () => { stops++; } });
  set({ since: Date.now() - 6000 });
  await tick(20);
  cancel.click();
  assert.equal(stops, 1);
  set({ since: Date.now() - 6000, stopping: true });
  await tick(20);
  assert.equal(main.textContent, "Stopping…");
  assert.equal(main.disabled, true);
  assert.equal(cancel.hidden, true);
  set(null);
  assert.equal(main.textContent, "Fill again");
  assert.equal(main.disabled, false);
  panel.remove(doc);
});

function reviewScript() {
  const handlers = [];
  const ns = { stopFill() { ns.stopped = true; } };
  const chrome = {
    runtime: {
      id: "me",
      getURL: (p) => `chrome-extension://me/${p}`,
      sendMessage: async () => {},
      onConnect: { addListener() {} },
      onMessage: { addListener: (fn) => handlers.push(fn) },
    },
  };
  const code = fs.readFileSync(path.join(__dirname, "../src/content/review.js"), "utf8");
  new Function("chrome", "globalThis", code)(chrome, { __jfh: ns });
  const send = (message, sender) => {
    let reply;
    handlers.forEach((fn) => fn(message, sender, (r) => { reply = r; }));
    return reply;
  };
  return { ns, send };
}

test("only the side panel can stop a fill; a web page or another extension cannot", () => {
  const { ns, send } = reviewScript();
  send({ type: "stopFill" }, { id: "me", url: "https://evil.test/", tab: { id: 1 } });
  send({ type: "stopFill" }, { id: "other", url: "chrome-extension://other/src/popup/popup.html" });
  send({ type: "stopFill" }, { id: "me", url: "https://job.test/apply" });
  assert.equal(ns.stopped, undefined);
  const reply = send({ type: "stopFill" }, { id: "me", url: "chrome-extension://me/src/popup/popup.html" });
  assert.deepEqual(reply, { ok: true });
  assert.equal(ns.stopped, true);
});
