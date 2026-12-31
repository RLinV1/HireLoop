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
  assert.equal((bg.match(/\bfetch\s*\(/g) || []).length, 2);
  assert.match(bg, /fetch\(chrome\.runtime\.getURL\(path\), \{ cache: "no-store" \}\)/);
  assert.match(bg, /fetch\(`\$\{base\}\$\{path\}`/);
});

test("pages load only the extension's own scripts", () => {
  for (const file of sources.filter((f) => f.endsWith(".html"))) {
    const html = fs.readFileSync(file, "utf8");
    for (const [, src] of html.matchAll(/<script[^>]*src="([^"]+)"/g)) assert.doesNotMatch(src, /^(https?:)?\/\//, file);
  }
});

test("the manifest asks for https sites up front, plain http only when needed, and has no always-on content script", () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  assert.equal(m.manifest_version, 3);
  assert.deepEqual(m.host_permissions, ["https://*/*"]);
  assert.equal(m.content_scripts, undefined);
  assert.deepEqual(m.permissions.sort(), ["activeTab", "scripting", "sidePanel", "storage", "tabGroups"]);
  assert.equal(m.action.default_popup, undefined);
  assert.equal(m.side_panel.default_path, "src/popup/popup.html");
  assert.deepEqual(m.optional_host_permissions, ["http://*/*"]);
  assert.equal(m.externally_connectable, undefined);
  assert.deepEqual(m.web_accessible_resources, [
    { resources: ["src/popup/popup.html"], matches: ["http://*/*", "https://*/*"], use_dynamic_url: true },
  ]);
});

// One page may talk to the extension: HireLoop's own web app, for Auto
// Apply's queue, through src/web/bridge.js. Every other file keeps away from
// page messaging, and the bridge only relays to the service worker, which
// answers only the web app's exact origin and only Auto Apply's messages.
const BRIDGE = path.join("src", "web", "bridge.js");

test("no page can talk to the extension but the web app's bridge: no external messaging", () => {
  const m = JSON.parse(fs.readFileSync(path.join(root, "manifest.json"), "utf8"));
  assert.equal(m.externally_connectable, undefined);
  for (const file of sources.filter((f) => f.endsWith(".js"))) {
    const code = fs.readFileSync(file, "utf8");
    const rel = path.relative(root, file);
    assert.doesNotMatch(code, /onMessageExternal|onConnectExternal|\.onmessage\b/, rel);
    if (rel === BRIDGE) continue;
    assert.doesNotMatch(code, /addEventListener\(\s*["'`]message["'`]/, rel);
    assert.doesNotMatch(code, /\bpostMessage\s*\(/, rel);
  }
});

test("the bridge hears only its own window and origin, and relays only to the service worker", () => {
  const code = fs.readFileSync(path.join(root, BRIDGE), "utf8");
  assert.match(code, /if \(event\.source !== window \|\| event\.origin !== location\.origin\) return;/);
  assert.equal((code.match(/postMessage\(/g) || []).length, 2);
  for (const [, target] of code.matchAll(/postMessage\([^;]*?,\s*([\w.]+)\)/g)) assert.equal(target, "location.origin");
  assert.match(code, /chrome\.runtime\.sendMessage\(\{ type: "webApp", message: data\.message \}/);
  assert.doesNotMatch(code, /chrome\.storage|fetch|innerHTML|document\.cookie/);
});

test("the service worker answers the web app's exact origin only: Auto Apply's messages and a sign-in code", () => {
  const bg = fs.readFileSync(path.join(root, "src", "background.js"), "utf8");
  const body = bg.slice(bg.indexOf("async function fromWebApp"), bg.indexOf("function countsOf"));
  assert.match(body, /if \(!web \|\| !sender\.tab \|\| from !== web\.origin\) throw/);
  const types = [...body.matchAll(/case "([^"]+)":/g)].map((x) => x[1]).sort();
  assert.deepEqual(types, ["ping", "run/close", "run/open", "run/show", "run/status", "signedIn"]);
  assert.match(bg, /js: \["src\/web\/bridge\.js"\]/);
  assert.match(bg, /matches: \[web\.pattern\]/);
});

// The ATS score and the resume list are shown in the panel too (the
// applicant's own view, in a closed shadow root); they read the page's
// address from Chrome, never from the page.
test("the service worker's privileged requests stay popup-only", () => {
  const bg = fs.readFileSync(path.join(root, "src", "background.js"), "utf8");
  const set = /const POPUP_ONLY = new Set\(\[([\s\S]*?)\]\)/.exec(bg)[1];
  for (const type of ["connect", "signIn", "browserSignIn", "signOut", "disconnect", "fillTab", "claudeToken", "claudeNewToken", "claudeRevokeToken", "autoApplyAllowed", "resumeFile", "codeCheckNow", "codeLinkOpen", "codeStatusOf", "gmailCodes", "emailNotifications"]) {
    assert.match(set, new RegExp(`"${type}"`), type);
  }
});

// chrome.storage.local holds the server address and is locked to the
// extension's own pages (background.js, setAccessLevel). A content script
// that read it would break once locked, so none may touch chrome.storage:
// every script the worker injects or registers, and everything under
// src/content/ and src/web/.
test("no content script touches chrome.storage", () => {
  const bg = fs.readFileSync(path.join(root, "src", "background.js"), "utf8");
  const injected = [.../const CONTENT_FILES = \[([\s\S]*?)\];/.exec(bg)[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const registered = [...bg.matchAll(/js: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]));
  assert.ok(injected.includes("src/content/review.js") && registered.includes("src/web/bridge.js"));
  const folders = sources
    .map((f) => path.relative(root, f).split(path.sep).join("/"))
    .filter((rel) => /^src\/(content|web)\/.*\.js$/.test(rel));
  for (const rel of new Set([...injected, ...registered, ...folders])) {
    const code = fs.readFileSync(path.join(root, rel), "utf8");
    assert.doesNotMatch(code, /\bchrome\s*(\.\s*|\[\s*["'`])storage\b|\bstorage\s*\.\s*(local|session|sync|onChanged)\b/, rel);
  }
  assert.match(bg, /local\.setAccessLevel\(\{ accessLevel: "TRUSTED_CONTEXTS" \}\)/);
});

test("a review resets only on the extension's own message, never a page's", () => {
  const code = fs.readFileSync(path.join(root, "src", "content", "review.js"), "utf8");
  assert.match(code, /message\?\.type === "reviewReset" && sender\.id === chrome\.runtime\.id && !sender\.tab/);
});
