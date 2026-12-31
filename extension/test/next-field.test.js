"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { compileFile, load } = require("./helpers.js");
const fill = require("../src/content/fill.js");
const panel = require("../src/content/panel.js");

const PANEL = { id: "me", url: "chrome-extension://me/src/popup/popup.html" };
const WORKER = { id: "me" };

function page() {
  const dom = load("greenhouse-like.html");
  const doc = dom.window.document;
  doc.body.innerHTML = '<input id="a"><input id="b"><div id="box"><input type="radio" id="c1"><input type="radio" id="c2"></div><input id="d">';
  const el = (id) => doc.getElementById(id);
  const scrolled = [];
  dom.window.Element.prototype.scrollIntoView = function () { scrolled.push(this.id); };
  const handlers = [];
  const ns = {};
  const chrome = { runtime: {
    id: "me", sendMessage: async () => {}, onConnect: { addListener() {} }, onMessage: { addListener: (fn) => handlers.push(fn) },
  } };
  compileFile("content/review.js", ["chrome", "globalThis"])(chrome, { __jfh: ns });
  const row = (status, ...ids) => ({ status, d: { kind: "text", label: ids[0], el: el(ids[0]), els: ids.map(el) } });
  const rows = { d: row("needs", "d"), a: row("needs", "a"), b: row("filled", "b"), c: row("needs", "c1", "c2") };
  const show = () => ns.review.show({ results: Object.values(rows), targetOf: fill.targetOf, onClose() {} });
  const say = (message, sender) => handlers.forEach((fn) => fn(message, sender, () => {}));
  return { doc, el, rows, scrolled, show, next: (sender = WORKER) => { say({ type: "nextNeed" }, sender); return doc.activeElement.id; } };
}

test("Next goes through the fields that need the person, in page order, and round again", () => {
  const p = page();
  p.show();
  assert.deepEqual([p.next(), p.next(), p.next(), p.next()], ["a", "c1", "d", "a"]);
  assert.deepEqual(p.scrolled, ["a", "box", "d", "a"]);
  assert.ok(p.el("a").hasAttribute("data-jfh-flash"));
});

test("a field answered meanwhile is passed over, and the next one is still the one after it", () => {
  const p = page();
  p.show();
  p.next();
  p.rows.a.status = "kept";
  p.show();
  assert.deepEqual([p.next(), p.next(), p.next()], ["c1", "d", "c1"]);
});

test("a field the site took off the page is passed over", () => {
  const p = page();
  p.show();
  p.next();
  p.el("box").remove();
  p.el("a").remove();
  assert.equal(p.next(), "d");
});

test("with no fill, or nothing left, the cursor stays where it is, and only the extension can move it", () => {
  const p = page();
  p.el("b").focus();
  assert.equal(p.next(), "b", "no fill yet");
  p.show();
  assert.equal(p.next({ id: "other" }), "b");
  assert.equal(p.next({ id: "me", tab: { id: 1 }, url: "https://example.test/" }), "b", "another page's script");
  for (const r of Object.values(p.rows)) r.status = "kept";
  assert.equal(p.next(), "b");
});

test("the panel has Next in Needs you only when a field needs the person", () => {
  const doc = load("greenhouse-like.html").window.document;
  let pressed = 0;
  const onNext = () => { pressed += 1; };
  const one = { status: "needs", d: { label: "City", kind: "text", index: 0 } };
  const next = (shadow) => Array.from(shadow.querySelectorAll("button")).find((b) => b.textContent === "Next");
  const shown = next(panel.render(doc, { results: [one], onNext }));
  assert.equal(shown.closest("details").querySelector("summary").textContent, "Needs you (1)");
  shown.click();
  assert.equal(pressed, 1);
  assert.equal(next(panel.render(doc, { results: [{ ...one, status: "filled" }], onNext })), undefined);
  panel.remove(doc);
});
