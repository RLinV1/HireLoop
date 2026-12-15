import assert from "node:assert/strict";
import { test } from "node:test";

import { claudeCodeCommand, claudeDesktopConfig, CONTAINER } from "./mcp-setup.ts";

test("Claude Desktop's config passes the token by env, never in args", () => {
  const token = "hl_secret123";
  const entry = JSON.parse(claudeDesktopConfig(token)).mcpServers.hireloop;
  assert.deepEqual(entry.env, { HIRELOOP_TOKEN: token });
  assert.ok(entry.args.includes("HIRELOOP_TOKEN"));
  assert.ok(!entry.args.join(" ").includes(token));
  assert.ok(!entry.args.some((a: string) => a.startsWith("HIRELOOP_TOKEN=")));
});

test("Claude Desktop's config runs the bridge in the API container", () => {
  const entry = JSON.parse(claudeDesktopConfig("hl_x")).mcpServers.hireloop;
  assert.equal(entry.command, "docker");
  assert.deepEqual(entry.args.slice(0, 5), ["exec", "-i", "-e", "HIRELOOP_TOKEN", CONTAINER]);
  assert.deepEqual(entry.args.slice(-3), [".venv/bin/python", "-m", "app.connector.stdio"]);
});

test("the Claude Code command holds no token and reads it without echo", () => {
  const command = claudeCodeCommand("https://api.example.com/mcp");
  assert.ok(!command.includes("hl_"));
  assert.match(command, /read -rs HIRELOOP_TOKEN/);
  assert.match(
    command,
    /claude mcp add --transport http hireloop https:\/\/api\.example\.com\/mcp --header "Authorization: Bearer \$HIRELOOP_TOKEN"/,
  );
  assert.ok(command.endsWith("unset HIRELOOP_TOKEN"));
});
