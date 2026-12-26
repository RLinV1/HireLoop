import assert from "node:assert/strict";
import { test } from "node:test";

import { checkTheme, turnstilePassed } from "./turnstile-answer.ts";

const PASSED = { success: true, action: "login", hostname: "jobs.example.com" };
const SITE = "https://jobs.example.com";

test("a token from the login form on this site passes", () => {
  assert.equal(turnstilePassed(PASSED, "login", SITE), true);
});

test("a token from another form or site is refused", () => {
  for (const change of [
    { success: false },
    { action: "signup" },
    { action: undefined },
    { hostname: "localhost" },
    { hostname: undefined },
  ])
    assert.equal(turnstilePassed({ ...PASSED, ...change }, "login", SITE), false);
  assert.equal(turnstilePassed(null, "login", SITE), false);
});

test("the check is dark only on a page drawn dark", () => {
  assert.equal(checkTheme("normal"), "light");
  assert.equal(checkTheme("light"), "light");
  assert.equal(checkTheme("dark"), "dark");
});
