import assert from "node:assert/strict";
import { test } from "node:test";

import { webHref } from "./web-href.ts";

test("a web address is kept as it is", () => {
  assert.equal(
    webHref("https://meet.google.com/abc-defg-hij"),
    "https://meet.google.com/abc-defg-hij",
  );
  assert.equal(webHref("http://localhost:3000/login"), "http://localhost:3000/login");
  assert.equal(webHref("  https://zoom.us/j/1  "), "https://zoom.us/j/1");
});

test("anything else prints no link", () => {
  for (const url of [
    "javascript:alert(1)",
    "JavaScript://example.com/%0aalert(1)",
    "data:text/html,<script>alert(1)</script>",
    "vbscript:msgbox(1)",
    "mailto:someone@example.com",
    "meet.google.com/abc",
    "",
    "   ",
    null,
    undefined,
  ]) {
    assert.equal(webHref(url), null, String(url));
  }
});
