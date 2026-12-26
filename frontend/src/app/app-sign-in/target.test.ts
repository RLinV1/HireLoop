import assert from "node:assert/strict";
import { test } from "node:test";

import { appLink, loginPath, readChallenge, readTarget, targetOfNext } from "./target.ts";

const CHALLENGE = "a".repeat(43);

test("signing in first comes back to connect the same thing", () => {
  for (const target of ["app", "extension"] as const) {
    const next = new URL(loginPath(CHALLENGE, target), "https://x.test").searchParams.get("next");
    assert.equal(next, `/app-sign-in?challenge=${CHALLENGE}&app=${target}`);
    assert.equal(targetOfNext(next), target);
  }
});

test("only a real challenge is read, and an unknown target is the app", () => {
  assert.equal(readChallenge(CHALLENGE), CHALLENGE);
  for (const bad of [undefined, "", "a".repeat(42), `${"a".repeat(42)}/`, [CHALLENGE]])
    assert.equal(readChallenge(bad), null);
  assert.equal(readTarget("https://evil.example"), "app");
  assert.equal(targetOfNext("/connect/claude?x=1"), null);
});

test("the app's link carries the code alone", () => {
  assert.equal(appLink("abc"), "hireloop://signed-in?code=abc");
});
