"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { JSDOM } = require("jsdom");

const src = (file) => fs.readFileSync(path.join(__dirname, "..", "src", file), "utf8");
const tick = () => new Promise((resolve) => setTimeout(resolve, 10));

test("a panel left on a page after a reload says so and throws nothing", async () => {
  const dom = new JSDOM(src("popup/popup.html").replace(/<script[^>]*><\/script>/g, ""), { runScripts: "outside-only" });
  const { window } = dom;
  const errors = [];
  window.addEventListener("error", (event) => errors.push(event.message));
  const onReject = (err) => errors.push(err.message);
  process.on("unhandledRejection", onReject);
  let gone = false;
  const live = (value) => (...args) => {
    if (gone) throw new Error("Extension context invalidated.");
    return value(...args);
  };
  window.chrome = {
    runtime: {
      id: "me", getManifest: () => ({ version: "1.0.0" }), onMessage: { addListener() {} },
      sendMessage: live((message, done) => done({ ok: true, data: message.type === "status" ? { apiUrl: "https://a.test", webUrl: "", connected: true, signedIn: true } : false })),
    },
    storage: { local: { get: live(async () => ({})), set: live(async () => {}) }, onChanged: { addListener() {} } },
    permissions: { request: live(async () => true) },
  };
  window.eval("window.sidebar = (o) => { window.opts = o; return () => {}; };");
  window.eval(src("shared/server.js"));
  window.eval(src("popup/connect-prompt.js"));
  window.eval(src("popup/popup.js"));
  await tick();
  gone = true;
  delete window.chrome.runtime.id;
  for (const id of ["tick-agreements", "overwrite-site", "place-page", "sign-out", "claude-copy"]) window.document.getElementById(id).click();
  assert.deepEqual(JSON.parse(JSON.stringify(await window.opts.send({ type: "status" }))), { ok: false, error: "HireLoop was updated. Reload this page to use it again." });
  await tick();
  process.off("unhandledRejection", onReject);
  assert.deepEqual(errors, []);
  assert.equal(window.document.getElementById("message").textContent, "HireLoop was updated. Reload this page to use it again.");
  window.close();
});

test("every port reads why Chrome closed it, so a page kept for Back logs no error", () => {
  for (const file of ["popup/sidebar.js", "content/review.js"]) {
    const handler = src(file).split("port.onDisconnect.addListener(")[1].slice(0, 120);
    assert.match(handler, /chrome\.runtime\??\.lastError/, file);
  }
});
