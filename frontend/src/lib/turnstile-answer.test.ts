import assert from "node:assert/strict";
import { test } from "node:test";

import { turnstilePassed } from "./turnstile-answer.ts";

const PASSED = { success: true, action: "login", hostname: "jobs.example.com" };
const SITE = "https://jobs.example.com";

test("a token from the login form on this site passes", () => {
  assert.equal(turnstilePassed(PASSED, "login", SITE), true);
});

test("a token from another form or site is refused", () => {
  for (const change of [
    { success: false },
    { action: "signup" },
    { action: "reset" },
    { action: undefined },
    { hostname: "localhost" },
    { hostname: undefined },
  ])
    assert.equal(turnstilePassed({ ...PASSED, ...change }, "login", SITE), false);
  assert.equal(turnstilePassed(null, "login", SITE), false);
});
