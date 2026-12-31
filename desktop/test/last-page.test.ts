import assert from "node:assert/strict";
import { test } from "node:test";
import { parseLastPage } from "../src/core/last-page.ts";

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
    "/jobsite",
    "/jobs?code=1",
    "/jobs#x",
    "/jobs/../login",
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
