import assert from "node:assert/strict";
import { test } from "node:test";

import { estimatedPercent } from "./estimated-percent.ts";

test("starts at 0, only rises, and never says the work is done", () => {
  const at = [-5, 0, 1_000, 10_000, 20_000, 60_000, 600_000].map(estimatedPercent);
  assert.equal(at[0], 0);
  assert.equal(at[1], 0);
  assert.deepEqual(
    at,
    [...at].sort((a, b) => a - b),
  );
  assert.ok(at[2] > 0);
  assert.ok(at[4] > 50 && at[4] < 70);
  assert.ok(at.every((p) => p <= 95));
});
