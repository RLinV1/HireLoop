import { test } from "node:test";
import assert from "node:assert/strict";
import { isWebAddress, sameSite } from "../src/core/web-address.ts";

test("same site means same scheme, host and port", () => {
  const web = "http://localhost:3000";
  assert.ok(sameSite("http://localhost:3000/jobs?x=1", web));
  assert.ok(!sameSite("http://localhost:3001/jobs", web));
  assert.ok(!sameSite("https://localhost:3000/jobs", web));
  assert.ok(!sameSite("http://evil.example/", web));
  assert.ok(!sameSite("http://user@localhost:3000/", web));
  assert.ok(!sameSite("javascript:alert(1)", web));
  assert.ok(!sameSite("not a url", web));
  assert.ok(sameSite("https://app.example.com:443/x", "https://app.example.com"));
});

test("only http and https open in the browser", () => {
  assert.ok(isWebAddress("https://boards.greenhouse.io/x"));
  assert.ok(!isWebAddress("file:///C:/Windows/System32/calc.exe"));
  assert.ok(!isWebAddress("smb://server/share"));
  assert.ok(!isWebAddress("https://u:p@example.com"));
  assert.ok(!isWebAddress("nonsense"));
});
