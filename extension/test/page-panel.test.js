"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { JSDOM } = require("jsdom");

const { runFile } = require("./helpers.js");

const PANEL = "chrome-extension://me/src/popup/popup.html";

const windows = [];
test.after(() => windows.forEach((w) => w.close()));

function setup() {
  const dom = new JSDOM("<!doctype html><body><form><input></form></body>", { url: "https://jobs.example.test/apply", runScripts: "outside-only" });
  const { window } = dom;
  windows.push(window);
  const ticks = new Set();
  window.setInterval = (fn) => {
    ticks.add(fn);
    return fn;
  };
  window.clearInterval = (fn) => ticks.delete(fn);
  const attach = window.Element.prototype.attachShadow;
  const modes = [];
  window.Element.prototype.attachShadow = function open(init) {
    modes.push(init.mode);
    return attach.call(this, { ...init, mode: "open" });
  };
  const sent = [];
  let hear;
  window.chrome = {
    runtime: {
      id: "me",
      getURL: (p) => `chrome-extension://me/${p}`,
      sendMessage: async (m) => { sent.push(m); },
      onMessage: { addListener: (fn) => { hear = fn; } },
    },
  };
  runFile(dom.getInternalVMContext(), "content/page-panel.js");
  const shadow = () => window.document.getElementById("jfh-page-panel-host")?.shadowRoot;
  return {
    window, sent, modes, shadow, ticks,
    reload: () => {
      delete window.chrome.runtime.id;
      window.chrome.runtime.sendMessage = () => {
        throw new Error("Extension context invalidated.");
      };
    },
    again: () => runFile(dom.getInternalVMContext(), "content/page-panel.js"),
    panel: window.__jfh.pagePanel,
    hear: (message, sender = { id: "me" }) => hear(message, sender),
    icon: () => shadow().querySelector("button"),
    close: () => shadow().querySelector("button.close"),
    frame: () => shadow().querySelector("iframe"),
  };
}

test("shown folded, only the icon is on the page and no panel is loaded", () => {
  const t = setup();
  t.panel.show(false);
  assert.deepEqual(t.modes, ["closed"]);
  assert.equal(t.icon().hidden, false);
  assert.equal(t.icon().getAttribute("aria-label"), "Open HireLoop");
  assert.equal(t.icon().type, "button");
  assert.equal(t.frame(), null);
});

test("opened, the panel takes the icon's place; folded, it stays loaded behind the icon", () => {
  const t = setup();
  t.panel.show(true);
  const frame = t.frame();
  assert.equal(frame.src, PANEL);
  assert.equal(frame.title, "HireLoop");
  assert.equal(frame.hidden, false);
  assert.equal(t.icon().hidden, true);
  t.hear({ type: "pagePanel", open: false });
  assert.equal(t.frame(), frame, "an unfinished review is kept");
  assert.equal(frame.hidden, true);
  assert.equal(t.icon().hidden, false);
  assert.deepEqual(t.sent.map((m) => `${m.type} ${m.open}`), ["pagePanelState true", "pagePanelState false"]);
});

test("a script's click on the icon does nothing", () => {
  const t = setup();
  t.panel.show(false);
  t.icon().dispatchEvent(new t.window.MouseEvent("click", { bubbles: true }));
  assert.equal(t.frame(), null);
});

test("the toolbar icon opens it, then folds it", () => {
  const t = setup();
  t.panel.toggle();
  assert.equal(t.frame().hidden, false);
  t.panel.toggle();
  assert.equal(t.frame().hidden, true);
});

test("injected again it keeps the one panel, and a page that dropped it gets it back", () => {
  const t = setup();
  t.panel.show(true);
  t.again();
  t.window.__jfh.pagePanel.show(true);
  assert.equal(t.window.document.querySelectorAll("#jfh-page-panel-host").length, 1);
  t.shadow().host.remove();
  t.panel.toggle();
  assert.equal(t.frame().hidden, false);
});

test("only the extension moves it, and the side panel setting takes it off the page", () => {
  const t = setup();
  t.panel.show(true);
  t.hear({ type: "pagePanelGone" }, { id: "other" });
  assert.ok(t.shadow());
  t.hear({ type: "pagePanelGone" });
  assert.equal(t.shadow(), undefined);
});

test("a panel that comes back by itself leaves the cursor where the page put it", () => {
  const t = setup();
  const box = t.window.document.querySelector("input");
  box.focus();
  t.panel.show(true);
  assert.equal(t.window.document.activeElement, box);
});

test("the X takes HireLoop off the page and says so, and only a real press does it", () => {
  const t = setup();
  t.panel.show(false);
  assert.equal(t.close().getAttribute("aria-label"), "Close HireLoop on this tab");
  t.close().dispatchEvent(new t.window.MouseEvent("click", { bubbles: true }));
  assert.ok(t.shadow(), "a script's click does nothing");
  t.hear({ type: "pagePanel", close: true });
  assert.equal(t.shadow(), undefined);
  assert.deepEqual({ ...t.sent.at(-1) }, { type: "pagePanelState", closed: true });
  t.panel.toggle();
  assert.equal(t.frame().hidden, false, "the toolbar icon brings it back");
});

test("the X hides with the icon while the panel is open", () => {
  const t = setup();
  t.panel.show(true);
  assert.equal(t.close().hidden, true);
  t.hear({ type: "pagePanel", open: false });
  assert.equal(t.close().hidden, false);
});

test("a panel whose extension was reloaded takes itself off the page", () => {
  const t = setup();
  t.panel.show(true);
  for (const tick of t.ticks) tick();
  assert.ok(t.shadow(), "a working panel stays");
  t.reload();
  for (const tick of t.ticks) tick();
  assert.equal(t.shadow(), undefined);
  assert.equal(t.ticks.size, 0);
});

test("a press on a reloaded extension's panel removes it and never throws", () => {
  const t = setup();
  t.panel.show(false);
  t.reload();
  assert.doesNotThrow(() => t.panel.toggle());
  assert.equal(t.shadow(), undefined);
});

test("Escape folds it and puts the cursor back where it was on the page", () => {
  const t = setup();
  const box = t.window.document.querySelector("input");
  box.focus();
  t.panel.toggle();
  assert.notEqual(t.window.document.activeElement, box);
  t.hear({ type: "pagePanel", open: false, keyboard: true, back: true });
  assert.equal(t.frame().hidden, true);
  assert.equal(t.window.document.activeElement, box);
});

test("Escape goes to the icon when the page had no cursor or its box is gone", () => {
  const t = setup();
  t.panel.toggle();
  t.hear({ type: "pagePanel", open: false, keyboard: true, back: true });
  assert.equal(t.shadow().activeElement, t.icon());
  const box = t.window.document.querySelector("input");
  box.focus();
  t.panel.toggle();
  box.remove();
  t.hear({ type: "pagePanel", open: false, keyboard: true, back: true });
  assert.equal(t.shadow().activeElement, t.icon());
});

test("the fold button still leaves the cursor on the icon", () => {
  const t = setup();
  t.window.document.querySelector("input").focus();
  t.panel.toggle();
  t.hear({ type: "pagePanel", open: false, keyboard: true });
  assert.equal(t.shadow().activeElement, t.icon());
});
