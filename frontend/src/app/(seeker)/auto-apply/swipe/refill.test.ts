import assert from "node:assert/strict";
import { test } from "node:test";

import { refillFrom } from "./refill.ts";

const jobs = (...ids: string[]) => ids.map((id) => ({ id }));

test("new jobs are added in the server's order and the deck is not done", () => {
  const out = refillFrom(jobs("a", "b", "c"), new Set(["b"]), false, false);
  assert.deepEqual(out.fresh, jobs("a", "c"));
  assert.equal(out.exhausted, false);
  assert.equal(out.again, false);
});

test("nothing new with no swipe saving: every match has been seen", () => {
  const out = refillFrom(jobs("a", "b"), new Set(["a", "b"]), false, false);
  assert.deepEqual(out.fresh, []);
  assert.equal(out.exhausted, true);
});

test("an empty bank mid-visit also ends the deck", () => {
  assert.equal(refillFrom("empty", new Set(), false, false).exhausted, true);
});

test("only shown cards while swipes were saving is never the end of the deck", () => {
  // The read saw swipes not yet saved: those jobs came back and were filtered
  const seen = new Set(["a", "b", "c"]);
  const stillSaving = refillFrom(jobs("a", "b", "c"), seen, true, true);
  assert.equal(stillSaving.exhausted, false);
  assert.equal(stillSaving.again, false); // the landing refills
  const landedSince = refillFrom(jobs("a", "b", "c"), seen, true, false);
  assert.equal(landedSince.exhausted, false);
  assert.equal(landedSince.again, true); // read again now
  const startedDuring = refillFrom(jobs("a"), new Set(["a"]), false, true);
  assert.equal(startedDuring.exhausted, false);
});

test("a failed read is a failure, never the end of the deck", () => {
  const out = refillFrom(null, new Set(), false, false);
  assert.deepEqual([out.failed, out.exhausted, out.again], [true, false, false]);
});
