import assert from "node:assert/strict";
import { test } from "node:test";

import { assistantFor, isAssistantHost } from "./assistant.ts";

test("the consent page names ChatGPT for its own host", () => {
  assert.equal(assistantFor("chatgpt.com"), "ChatGPT");
  assert.equal(isAssistantHost("chatgpt.com"), true);
});

test("the consent page names Claude for Claude's hosts and loopback", () => {
  assert.equal(assistantFor("claude.ai"), "Claude");
  assert.equal(assistantFor("claude.com"), "Claude");
  assert.equal(assistantFor("localhost"), "Claude");
});

test("a host that only looks like an assistant's gets the warning", () => {
  for (const host of ["localhost", "chatgpt.com.evil.example", "evil.chatgpt.com", "constructor"]) {
    assert.equal(isAssistantHost(host), false, host);
  }
});
