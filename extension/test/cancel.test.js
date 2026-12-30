"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { compileFile, load } = require("./helpers.js");
const panel = require("../src/content/panel.js");

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));

function drawn(view) {
  const doc = load("greenhouse-like.html").window.document;
  let set;
  const shadow = panel.render(doc, { results: [], onBusy: (fn) => { set = fn; }, ...view });
  return { doc, shadow, set, cancel: shadow.querySelector(".act .quiet"), main: shadow.querySelector(".act button.primary") };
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
  const connects = [];
  const sent = [];
  const ns = { stopFill() { ns.stopped = true; } };
  const chrome = {
    runtime: {
      id: "me",
      getURL: (p) => `chrome-extension://me/${p}`,
      sendMessage: async (message) => { sent.push(message); },
      onConnect: { addListener: (fn) => connects.push(fn) },
      onMessage: { addListener: (fn) => handlers.push(fn) },
    },
  };
  compileFile("content/review.js", ["chrome", "globalThis"])(chrome, { __jfh: ns });
  const send = (message, sender) => {
    let reply;
    handlers.forEach((fn) => fn(message, sender, (r) => { reply = r; }));
    return reply;
  };
  const open = (id) => {
    const gone = [];
    connects.forEach((fn) => fn({
      name: `review:${id}`, sender: { id: "me", url: "chrome-extension://me/src/popup/popup.html" },
      disconnect() {}, onDisconnect: { addListener: (f) => gone.push(f) },
    }));
    return () => gone.forEach((f) => f());
  };
  return { ns, send, open, sent };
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

test("Fill works after a stop even though Fill loads the page script again, and the old run shows nothing", async () => {
  const bundles = [];
  const shown = [];
  const dom = load("greenhouse-like.html").window;
  const ns = {
    scan: { scan: () => [], watchEmbedded: () => () => {}, embeddedForms: () => [], isFormAddress: () => true },
    job: { closedPosting: () => false, pageJob: () => ({}), jobText: () => "", pageText: () => "" },
    questionButton: { remove() {} },
    fill: { targetOf() {}, clearMarks() {} },
    review: { show: (view) => shown.push(view) },
  };
  const chrome = {
    runtime: {
      sendMessage: (message, reply) => {
        if (message.type === "bundle") bundles.push(reply);
        else if (reply) reply({ ok: true, data: null });
      },
    },
  };
  const inject = () => compileFile("content/main.js", ["chrome", "globalThis", "window", "document", "location", "performance", "setTimeout", "MutationObserver"])(
    chrome, { __jfh: ns }, dom, dom.document, dom.location, { now: () => 1e9, getEntriesByType: () => [] }, (fn) => setTimeout(fn, 0), dom.MutationObserver);
  const until = async (n) => { for (let i = 0; i < 200 && bundles.length < n; i++) await tick(5); };
  inject();
  await until(1);
  assert.equal(bundles.length, 1);
  inject();
  await tick(50);
  assert.equal(bundles.length, 1);
  ns.stopFill();
  inject();
  await until(2);
  assert.equal(bundles.length, 2);
  bundles[0]({ ok: false, error: "old run" });
  await tick(20);
  assert.deepEqual(shown, []);
  bundles[1]({ ok: false, error: "new run" });
  await tick(20);
  assert.deepEqual(shown.map((v) => v.error), ["new run"]);
});

test("closing the panel keeps the review, and opening it again shows the same one", () => {
  const { ns, send, open, sent } = reviewScript();
  const calls = [];
  ns.review.show({ job: { title: "Engineer" }, results: [{ d: { kind: "text", label: "Email" }, key: "email", status: "filled", value: "a@b.test" }], onClose: () => calls.push("closed"), onPanel: (on) => calls.push(on) });
  const id = sent.at(-1).id;
  open(id)();
  assert.deepEqual(calls, [true, false]);
  sent.length = 0;
  send({ type: "getReview" }, { id: "me", url: "chrome-extension://me/src/popup/popup.html" });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].type, "reviewReady");
  assert.equal(sent[0].id, id);
  assert.equal(sent[0].results[0].value, "a@b.test");
  open(id);
  assert.deepEqual(calls, [true, false, true]);
});

test("an older panel going away does not pause the one that replaced it", () => {
  const { ns, open, sent } = reviewScript();
  const calls = [];
  ns.review.show({ results: [], onClose() {}, onPanel: (on) => calls.push(on) });
  const first = open(sent.at(-1).id);
  open(sent.at(-1).id);
  first();
  assert.deepEqual(calls, [true, true]);
});

test("a new account or a sign-out still ends the review", () => {
  const { ns, send, sent } = reviewScript();
  let closed = 0;
  ns.review.show({ results: [], onClose: () => { closed++; } });
  send({ type: "reviewReset" }, { id: "me" });
  assert.equal(closed, 1);
  sent.length = 0;
  send({ type: "getReview" }, { id: "me", url: "chrome-extension://me/src/popup/popup.html" });
  assert.equal(sent.length, 0);
});
