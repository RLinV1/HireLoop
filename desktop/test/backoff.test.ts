import assert from "node:assert/strict";
import { test } from "node:test";
import { EVERY_MS, RETRY_MS, nextLookIn } from "../src/core/backoff.ts";

test("looks that work wait ten minutes", () => {
  assert.equal(EVERY_MS, 600_000);
  assert.equal(nextLookIn(0), EVERY_MS);
});

test("failed looks retry after 1, 2, then 5 minutes, and stay at 5", () => {
  assert.deepEqual(RETRY_MS, [60_000, 120_000, 300_000]);
  assert.equal(nextLookIn(1), 60_000);
  assert.equal(nextLookIn(2), 120_000);
  assert.equal(nextLookIn(3), 300_000);
  assert.equal(nextLookIn(4), 300_000);
  assert.equal(nextLookIn(1_000), 300_000);
});

test("a retry never waits longer than the usual look", () => {
  for (let n = 1; n < 10; n++) assert.ok(nextLookIn(n) < EVERY_MS);
});

test("odd counts fall back to the usual wait", () => {
  assert.equal(nextLookIn(-1), EVERY_MS);
  assert.equal(nextLookIn(Number.NaN), EVERY_MS);
  assert.equal(nextLookIn(1.5), 60_000);
});
