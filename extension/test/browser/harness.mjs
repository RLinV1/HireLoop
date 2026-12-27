// Shared parts of the browser runs: a page server for the fixtures (with
// the React fixture bundled on the fly), a test copy of the extension that
// a test can drive, and a Chromium with that copy loaded.
import { chromium } from "playwright-core";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const extensionDir = path.resolve(here, "../..");
export const fixturesDir = path.resolve(here, "../fixtures");

/** A React fixture (`<name>.jsx`) bundled into one classic script (React, react-dom, react-select). */
export async function bundleReact(name = "react-app") {
  const esbuild = await import("esbuild");
  const out = await esbuild.build({
    entryPoints: [path.join(fixturesDir, `${name}.jsx`)],
    bundle: true,
    write: false,
    format: "iife",
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
    logLevel: "silent",
  });
  return out.outputFiles[0].text;
}

/**
 * Serves the fixtures on `port` at each of `hosts`. "CROSS_ORIGIN" in a
 * page becomes `crossOrigin`, so a page can frame another host's page.
 */
export async function servePages({ port, hosts = ["127.0.0.1"], crossOrigin = "" }) {
  const bundles = new Map();
  const posts = [];
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    if (req.method !== "GET") {
      posts.push({ method: req.method, url: req.url, host: req.headers.host });
      res.writeHead(405);
      return res.end();
    }
    const bundle = /^\/bundle\/([\w-]+)\.js$/.exec(url.pathname);
    if (bundle && fs.existsSync(path.join(fixturesDir, `${bundle[1]}.jsx`))) {
      if (!bundles.has(bundle[1])) bundles.set(bundle[1], await bundleReact(bundle[1]));
      res.writeHead(200, { "Content-Type": "text/javascript" });
      return res.end(bundles.get(bundle[1]));
    }
    const name = path.basename(url.pathname);
    const file = path.join(fixturesDir, name);
    if (!name.endsWith(".html") || !fs.existsSync(file)) {
      res.writeHead(404);
      return res.end();
    }
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end(fs.readFileSync(file, "utf8").replaceAll("CROSS_ORIGIN", crossOrigin));
  });
  const servers = [];
  for (const host of hosts) {
    const s = host === hosts[0] ? server : http.createServer((req, res) => server.emit("request", req, res));
    await new Promise((resolve) => s.listen(port, host, resolve));
    servers.push(s);
  }
  return { posts, close: () => servers.forEach((s) => s.close()) };
}

/**
 * A copy of the extension a test can drive: its manifest grants `hosts` up
 * front (a test can't answer Chrome's permission prompt, nor click the
 * toolbar for activeTab), and with `openPanel` the review panel's shadow
 * root is open so the test can read and click it. Nothing else changes.
 */
export function testCopy(hosts, { openPanel = false } = {}) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "jfh-e2e-"));
  const copy = path.join(work, "extension");
  fs.cpSync(extensionDir, copy, {
    recursive: true,
    filter: (src) => !src.includes(`${path.sep}node_modules`) && !src.includes(`${path.sep}test`),
  });
  const manifestPath = path.join(copy, "manifest.json");
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  manifest.host_permissions = hosts;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  if (openPanel) {
    const panelPath = path.join(copy, "src/content/panel.js");
    const code = fs.readFileSync(panelPath, "utf8");
    if (!code.includes('attachShadow({ mode: "closed" })')) throw new Error("panel.js no longer opens a closed shadow root");
    fs.writeFileSync(panelPath, code.replace('attachShadow({ mode: "closed" })', 'attachShadow({ mode: "open" })'));
  }
  return { work, copy };
}

// `autoDraft` and `answerOnFill`: off unless asked for, so a run against a real stack with a
// model running still sees written questions left blank, as its checks expect.
export async function launch(copy, work, { args = [], video = null, autoDraft = false, answerOnFill = false } = {}) {
  const context = await chromium.launchPersistentContext(path.join(work, "profile"), {
    executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
    headless: true,
    // `video`: record (screencast.mjs) at 1440x900, twice the pixels.
    ...(video ? { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 } : {}),
    args: [`--disable-extensions-except=${copy}`, `--load-extension=${copy}`, "--no-sandbox", ...args],
  });
  let [worker] = context.serviceWorkers();
  if (!worker) worker = await context.waitForEvent("serviceworker", { timeout: 15000 });
  await worker.evaluate((settings) => chrome.storage.local.set(settings), { autoDraft, answerOnFill });
  return { context, worker, extensionId: new URL(worker.url()).host };
}

// The same HTML as Chrome's side panel, open as an extension tab so
// Playwright can inspect it. Wait for this fill, including a repeated fill.
export async function fillAndReview(worker, sidebar, tabId, embedded = false) {
  const selector = `.review[data-tab="${tabId}"]${embedded ? ':not([data-frame="0"])' : '[data-frame="0"]'}`;
  const previous = await sidebar.locator(selector).first().evaluateAll((nodes) => nodes[0]?.dataset.review);
  await worker.evaluate((id) => self.inject(id), tabId);
  await sidebar.waitForSelector(previous ? `${selector}:not([data-review="${previous}"])` : selector,
    { state: "attached", timeout: 60000 });
}

/** A tiny TAP-style runner: each check logs ok / not ok and never stops the run. */
export function checker() {
  let failures = 0;
  const results = [];
  async function check(name, fn) {
    try {
      await fn();
      results.push({ name, ok: true });
      console.log(`ok - ${name}`);
    } catch (err) {
      failures++;
      results.push({ name, ok: false });
      console.log(`not ok - ${name}\n  ${String((err && err.stack) || err).split("\n").slice(0, 20).join("\n  ")}`);
    }
  }
  return { check, results, failures: () => failures };
}
