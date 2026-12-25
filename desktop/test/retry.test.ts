import assert from "node:assert/strict";
import { test } from "node:test";
import { EVERY_MS, nextLook } from "../src/core/retry.ts";

const MINUTE = 60_000;

test("after a look that worked, the next is ten minutes away", () => {
  assert.equal(nextLook(0), EVERY_MS);
  assert.equal(EVERY_MS, 10 * MINUTE);
});

test("failed looks try again after 1, 2, then every 5 minutes", () => {
  assert.deepEqual(
    [1, 2, 3, 4, 50].map(nextLook),
    [1, 2, 5, 5, 5].map((m) => m * MINUTE),
  );
});
