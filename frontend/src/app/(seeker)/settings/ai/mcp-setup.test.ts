import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { chatgptPrompt, claudePrompt, CONTAINER, isPublic } from "./mcp-setup.ts";

const LIVE = "https://api.example.com/mcp";
const LOCAL = "http://localhost:8000/mcp";
const TOKEN = "hl_secret123";

const blocks = (prompt: string) =>
  prompt
    .split("\n")
    .filter((line) => line.startsWith("{"))
    .map((line) => JSON.parse(line).hireloop);

test("the Claude prompt holds the whole Claude Code entry", () => {
  const [entry] = blocks(claudePrompt(LIVE, TOKEN));
  assert.deepEqual(entry, {
    type: "http",
    url: LIVE,
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
});

test("the Claude prompt has Claude edit a file, never run a command with the token", () => {
  for (const url of [LIVE, LOCAL]) {
    const prompt = claudePrompt(url, TOKEN);
    assert.ok(!prompt.includes("claude mcp add"));
    assert.match(prompt, /never put the token in a terminal command/i);
  }
});

test("on a public server the Claude app signs in through a connector, without Docker", () => {
  const prompt = claudePrompt(LIVE, TOKEN);
  assert.match(prompt, /Add custom connector/);
  assert.ok(!prompt.includes("docker"));
});

test("on this computer Claude Desktop runs the bridge, the token in env and not in args", () => {
  const prompt = claudePrompt(LOCAL, TOKEN);
  const desktop = blocks(prompt)[1];
  assert.equal(desktop.command, "docker");
  assert.deepEqual(desktop.env, { HIRELOOP_TOKEN: TOKEN });
  assert.deepEqual(desktop.args, [
    "exec",
    "-i",
    "-e",
    "HIRELOOP_TOKEN",
    CONTAINER,
    ".venv/bin/python",
    "-m",
    "app.connector.stdio",
  ]);
  assert.ok(!prompt.includes("Add custom connector"));
});

test("the ChatGPT prompt names the server and holds no token", () => {
  const prompt = chatgptPrompt(LIVE);
  assert.ok(prompt.includes(LIVE));
  assert.ok(!prompt.includes("hl_"));
});

test("ChatGPT reaches only a server with a public https address", () => {
  assert.equal(isPublic(LIVE), true);
  for (const url of [LOCAL, "https://localhost/mcp", "https://127.0.0.1:8000/mcp", "", "nonsense"])
    assert.equal(isPublic(url), false, url);
});

test("the extension's panel gives the same prompts", () => {
  const source = readFileSync(
    new URL("../../../../../../extension/src/popup/connect-prompt.js", import.meta.url),
    "utf8",
  );
  const panel = new Function(`${source}; return { claudePrompt, chatgptPrompt, isPublic };`)();
  for (const url of [LIVE, LOCAL]) {
    assert.equal(panel.claudePrompt(url, TOKEN), claudePrompt(url, TOKEN));
    assert.equal(panel.chatgptPrompt(url), chatgptPrompt(url));
    assert.equal(panel.isPublic(url), isPublic(url));
  }
});
