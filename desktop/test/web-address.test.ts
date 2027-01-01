import { test } from "node:test";
import assert from "node:assert/strict";
import { isMailLink, isWebAddress, pathOnSite, sameSite } from "../src/core/web-address.ts";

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

test("an email link opens the mail app only with an address and plain message fields", () => {
  assert.ok(isMailLink("mailto:jobs@example.com"));
  assert.ok(isMailLink("MAILTO:jobs@example.com?subject=Hello%20there&body=Hi&cc=a@example.com"));
  assert.ok(!isMailLink("mailto:"));
  assert.ok(!isMailLink("mailto:jobs@example.com?attach=C:/Users/me/secret.txt"));
  assert.ok(!isMailLink("mailto:jobs@example.com?subject=Hi&ATTACHMENT=/etc/passwd"));
  assert.ok(!isMailLink("https://example.com/mailto:a@example.com"));
  assert.ok(!isMailLink("tel:+16315550100"));
  assert.ok(!isMailLink("nonsense"));
});

test("a page's path is read under the site's own path, a whole segment at a time", () => {
  assert.equal(pathOnSite("http://localhost:3000/login?next=%2Fjobs", "http://localhost:3000"), "/login");
  assert.equal(pathOnSite("http://localhost:3000/", "http://localhost:3000"), "/");
  const web = "https://host.example/hireloop";
  assert.equal(pathOnSite("https://host.example/hireloop/login", web), "/login");
  assert.equal(pathOnSite("https://host.example/hireloop/jobs/42", web), "/jobs/42");
  assert.equal(pathOnSite("https://host.example/hireloop", web), "/");
  assert.equal(pathOnSite("https://host.example/hireloop/", web), "/");
  assert.equal(pathOnSite("https://host.example/hireloop/a/b", "https://host.example/hireloop/a"), "/b");
  for (const url of [
    "https://host.example/hireloopx/login",
    "https://host.example/login",
    "https://host.example/",
    "https://host.example/HireLoop/login",
    "https://host.example/other/hireloop/login",
    "https://elsewhere.example/hireloop/login",
    "http://host.example/hireloop/login",
    "not a url",
  ]) {
    assert.equal(pathOnSite(url, web), null, url);
  }
});
