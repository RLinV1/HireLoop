import { test } from "node:test";
import assert from "node:assert/strict";
import { guessWebAddress, isWebAddress, parseWebAddress, sameSite } from "../src/core/web-address.ts";

test("the website the server names, as it is", () => {
  assert.equal(guessWebAddress("https://app.example.com/", "https://api.example.com"), "https://app.example.com");
  assert.equal(guessWebAddress("http://localhost:3000", "http://localhost:8000"), "http://localhost:3000");
});

test("a loopback website on another machine becomes the API's host with the website's port", () => {
  assert.equal(guessWebAddress("http://localhost:3000", "http://192.168.1.20:8000"), "http://192.168.1.20:3000");
  assert.equal(guessWebAddress("http://127.0.0.1:3000", "https://home.example.com"), "https://home.example.com:3000");
});

test("no website", () => {
  assert.equal(guessWebAddress("", "http://localhost:8000"), null);
  assert.equal(guessWebAddress(null, "http://localhost:8000"), null);
  assert.equal(guessWebAddress("http://public.example.com", "http://localhost:8000"), null);
});

test("typed website addresses are checked as the API's", () => {
  assert.equal(parseWebAddress("192.168.1.20:3000"), "https://192.168.1.20:3000");
  assert.throws(() => parseWebAddress("javascript:alert(1)"), /website's address/);
});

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
