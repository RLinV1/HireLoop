"use strict";

// The extension reaches the network only from its service worker, only
// through fetch to the configured server, and loads no code from anywhere.
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
function files(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(path.join(dir, e.name)) : [path.join(dir, e.name)]);
}
const sources = files(path.join(root, "src")).filter((f) => /\.(js|html)$/.test(f));

test("only the service worker calls fetch, and nothing else opens a connection", () => {
  for (const file of sources) {
    const code = fs.readFileSync(file, "utf8");
    const rel = path.relative(root, file);
    if (rel !== path.join("src", "background.js")) assert.doesNotMatch(code, /\bfetch\s*\(/, rel);
    assert.doesNotMatch(code, /XMLHttpRequest|WebSocket|EventSource|sendBeacon|new Image\(|eval\(|new Function\(/, rel);
  }
  const bg = fs.readFileSync(path.join(root, "src", "background.js"), "utf8");
  assert.equal((bg.match(/\bfetch\s*\(/g) || []).length, 1);
  assert.match(bg, /fetch\(`\$\{base\}\$\{path\}`/);
});

test("pages load only the extension's own scripts", () => {
  for (const file of sources.filter((f) => f.endsWith(".html"))) {
    const html = fs.readFileSync(file, "utf8");
    for (const [, src] of html.matchAll(/<script[^>]*src="([^"]+)"/g)) assert.doesNotMatch(src, /^(https?:)?\/\//, file);
  }
});

test("the manifest asks for no host up front and no always-on content script", () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  assert.equal(m.manifest_version, 3);
  assert.equal(m.host_permissions, undefined);
  assert.equal(m.content_scripts, undefined);
  assert.deepEqual(m.permissions.sort(), ["activeTab", "scripting", "sidePanel", "storage"]);
  assert.equal(m.action.default_popup, undefined);
  assert.equal(m.side_panel.default_path, "src/popup/popup.html");
  assert.deepEqual(m.optional_host_permissions, ["http://*/*", "https://*/*"]);
  assert.equal(m.externally_connectable, undefined);
});

test("no page can talk to the extension: no window message listeners, no external messaging", () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  assert.equal(m.externally_connectable, undefined);
  for (const file of sources.filter((f) => f.endsWith(".js"))) {
    const code = fs.readFileSync(file, "utf8");
    const rel = path.relative(root, file);
    assert.doesNotMatch(code, /onMessageExternal|onConnectExternal|\.onmessage\b/, rel);
    assert.doesNotMatch(code, /addEventListener\(\s*["'`]message["'`]/, rel);
    assert.doesNotMatch(code, /\bpostMessage\s*\(/, rel);
  }
});

// The ATS score and the resume list are shown in the panel too (the
// applicant's own view, in a closed shadow root); they read the page's
// address from Chrome, never from the page.
test("the service worker's privileged requests stay popup-only", () => {
  const bg = fs.readFileSync(path.join(root, "src", "background.js"), "utf8");
  const set = /const POPUP_ONLY = new Set\(\[([\s\S]*?)\]\)/.exec(bg)[1];
  for (const type of ["connect", "signIn", "signOut", "disconnect", "fillTab", "claudeToken", "claudeNewToken", "claudeRevokeToken"]) {
    assert.match(set, new RegExp(`"${type}"`), type);
  }
});
