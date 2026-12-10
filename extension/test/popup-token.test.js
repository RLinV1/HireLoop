// The Claude Desktop config must keep the token out of the docker command
// line (shell history, ps): it goes in the entry's env, and args name the
// variable without a value.
"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");

const src = readFileSync(path.join(__dirname, "../src/popup/popup.js"), "utf8");
const fn = src.match(/function claudeDesktopSetup[\s\S]*?\n}\n/)[0];
const claudeDesktopSetup = new Function(`const CONTAINER = "hireloop-api-1"; ${fn}; return claudeDesktopSetup;`)();

test("claudeDesktopSetup passes the token by env, not argv", () => {
  const token = "hl_secret123";
  const entry = JSON.parse(claudeDesktopSetup(token)).mcpServers.hireloop;
  assert.deepEqual(entry.env, { HIRELOOP_TOKEN: token });
  assert.ok(entry.args.includes("HIRELOOP_TOKEN"));
  assert.ok(!entry.args.join(" ").includes(token));
  assert.ok(!entry.args.some((a) => a.startsWith("HIRELOOP_TOKEN=")));
});
