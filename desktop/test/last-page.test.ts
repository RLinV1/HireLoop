import assert from "node:assert/strict";
import { test } from "node:test";
import { lastPageOf, parseLastPage, startPageAt } from "../src/core/last-page.ts";

test("the applicant's own pages are remembered", () => {
  for (const page of ["/home", "/jobs", "/jobs/42", "/jobs/42/tailor", "/settings/personal", "/companies/acme%20inc"]) {
    assert.equal(parseLastPage(page), page);
  }
});

test("sign-in, session and unknown pages, and anything that isn't a plain path, are not", () => {
  for (const page of [
    "/",
    "/login",
    "/signup",
    "/app-session",
    "/app-sign-in",
    "/auth/callback",
    "/connect/claude",
    "/passwords",
    "/admin",
    "/settings/notifications/gmail-finish",
    "/settings/integrations/calendar-finish",
    "/jobsite",
    "/jobs?code=1",
    "/jobs#x",
    "/jobs/../login",
    "/jobs/%2e%2e/%2E%2e/elsewhere",
    "/jobs/.%2e/login",
    "/jobs/%2e",
    "/settings/notifications/gmail%2Dfinish",
    "/jobs/%zz",
    "/jobs//elsewhere.example.com",
    "//elsewhere.example.com",
    "https://elsewhere.example.com/jobs",
    "/jobs/" + "a".repeat(300),
    7,
    null,
  ]) {
    assert.equal(parseLastPage(page), null, String(page));
  }
});

test("the page kept is the path under the site's own path", () => {
  assert.equal(lastPageOf("http://localhost:3000/jobs/42?note=private", "http://localhost:3000"), "/jobs/42");
  const web = "https://host.example/hireloop";
  assert.equal(lastPageOf("https://host.example/hireloop/applications?note=private", web), "/applications");
  assert.equal(lastPageOf("https://host.example/hireloop/login", web), null);
  assert.equal(lastPageOf("https://host.example/hireloop", web), null);
  assert.equal(lastPageOf("https://host.example/hireloopx/jobs", web), null);
  assert.equal(lastPageOf("https://host.example/jobs", web), null);
  assert.equal(lastPageOf("https://elsewhere.example/hireloop/jobs", web), null);
});

test("a kept page opens only as itself, on the site's own origin and under its path", () => {
  const web = "https://host.example/hireloop";
  assert.equal(startPageAt(web, "/applications"), "/applications");
  assert.equal(startPageAt("http://localhost:3000", "/jobs/42"), "/jobs/42");
  for (const page of [null, "/login", "/jobs/%2e%2e/%2e%2e/elsewhere", "//elsewhere.example/jobs", "/jobs/../../x"]) {
    assert.equal(startPageAt(web, page), undefined, String(page));
  }
});
