"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const POPUP = path.join(__dirname, "../src/popup");

function popup() {
  const { window } = new JSDOM(fs.readFileSync(path.join(POPUP, "popup.html"), "utf8"));
  const style = window.document.createElement("style");
  style.textContent = fs.readFileSync(path.join(POPUP, "popup.css"), "utf8");
  window.document.head.append(style);
  return window;
}

test("every screen of the side panel keeps its words off the panel's edges", () => {
  const window = popup();
  for (const id of ["restart", "connect", "server", "sign-in", "home"]) {
    const { paddingLeft, paddingRight } = window.getComputedStyle(window.document.getElementById(id));
    assert.deepEqual([paddingLeft, paddingRight], ["16px", "16px"], id);
  }
});

test("the envelope is a named 32px button in the top bar, just before Settings", () => {
  const window = popup();
  const button = window.document.querySelector("header.brand > button#check-code");
  assert.equal(button.nextElementSibling.id, "settings");
  assert.equal(button.type, "button");
  assert.equal(button.hidden, true, "until the panel knows the person is signed in and the server offers codes");
  assert.equal(button.getAttribute("aria-label"), "Check Gmail for a verification code");
  assert.equal(button.title, "Check Gmail for a verification code");
  assert.equal(button.querySelector("svg").getAttribute("aria-hidden"), "true");
  button.hidden = false;
  const { width, height } = window.getComputedStyle(button);
  assert.deepEqual([width, height], ["32px", "32px"]);
});
