import assert from "node:assert/strict";
import { test } from "node:test";

import { canRemove, trackerStage } from "./tracker-stage.ts";

test("every job not sent yet is In Progress", () => {
  for (const stored of ["saved", "in_progress", "queued", "needs_you"] as const) {
    assert.equal(trackerStage(stored), "in_progress");
  }
});

test("a sent application keeps its stage", () => {
  for (const stored of ["applied", "interviewing", "offer", "rejected"] as const) {
    assert.equal(trackerStage(stored), stored);
  }
});

test("only a saved or started job can be removed from the Tracker", () => {
  assert.equal(canRemove("saved"), true);
  assert.equal(canRemove("in_progress"), true);
  assert.equal(canRemove("queued"), false);
  assert.equal(canRemove("needs_you"), false);
  assert.equal(canRemove("applied"), false);
});
