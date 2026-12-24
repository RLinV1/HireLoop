import assert from "node:assert/strict";
import { test } from "node:test";
import { FRESH_MS, Freshness } from "../src/core/freshness.ts";

test("the first look is due, and one within 30 seconds isn't", () => {
  const f = new Freshness();
  assert.equal(FRESH_MS, 30_000);
  assert.equal(f.due(1_000), true);
  assert.equal(f.due(1_000 + 29_999), false);
  assert.equal(f.due(1_000 + 30_000), true);
  assert.equal(f.due(1_000 + 30_001), false);
});

test("a look made another way (sign-in) counts", () => {
  const f = new Freshness();
  f.looked(0);
  assert.equal(f.due(10_000), false);
  assert.equal(f.due(30_000), true);
});

test("a swipe since the last look makes the next one due, once", () => {
  const f = new Freshness();
  f.looked(0);
  f.markStale();
  assert.equal(f.due(1_000), true);
  assert.equal(f.due(2_000), false);
});

test("a clock set back looks again", () => {
  const f = new Freshness();
  f.looked(100_000);
  assert.equal(f.due(50_000), true);
});

test("after sign-out the next look is due", () => {
  const f = new Freshness();
  f.looked(0);
  f.reset();
  assert.equal(f.due(1), true);
});
