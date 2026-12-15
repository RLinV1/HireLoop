// The Claude Desktop config must keep the token out of the docker command
// line (shell history, ps): it goes in the entry's env, and args name the
// variable without a value. The Claude Code command holds no token at all.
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

const codeFn = src.match(/function claudeCodeSetup[\s\S]*?\n}\n/)[0];
const claudeCodeSetup = new Function(`${codeFn}; return claudeCodeSetup;`)();

test("claudeCodeSetup holds no token and reads it without echo", () => {
  assert.equal(claudeCodeSetup.length, 1);
  const command = claudeCodeSetup("http://localhost:8000/mcp");
  assert.ok(!command.includes("hl_"));
  assert.match(command, /read -rs HIRELOOP_TOKEN/);
  assert.match(command, /--header "Authorization: Bearer \$HIRELOOP_TOKEN"/);
  assert.ok(command.endsWith("unset HIRELOOP_TOKEN"));
});

test("the popup shows the token on its own, beside the setups", () => {
  assert.match(src, /\$\("claude-token"\)\.value = token;/);
  assert.match(src, /claudeCodeSetup\(mcpUrl\)/);
});
