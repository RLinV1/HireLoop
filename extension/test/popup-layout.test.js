"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const POPUP = path.join(__dirname, "../src/popup");

test("every screen of the side panel keeps its words off the panel's edges", () => {
  const html = fs.readFileSync(path.join(POPUP, "popup.html"), "utf8");
  const { window } = new JSDOM(html);
  const style = window.document.createElement("style");
  style.textContent = fs.readFileSync(path.join(POPUP, "popup.css"), "utf8");
  window.document.head.append(style);
  for (const id of ["restart", "connect", "server", "sign-in", "home"]) {
    const { paddingLeft, paddingRight } = window.getComputedStyle(window.document.getElementById(id));
    assert.deepEqual([paddingLeft, paddingRight], ["16px", "16px"], id);
  }
});
