import assert from "node:assert/strict";
import { test } from "node:test";

import { canRemove, lacksResume, sentOn, trackerStage } from "./tracker-stage.ts";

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

test("a job moved back to In Progress shows no sent date", () => {
  const day = "2026-12-01T12:00:00Z";
  for (const stored of ["saved", "in_progress", "queued", "needs_you"] as const) {
    assert.equal(sentOn(stored, day), null);
  }
  for (const stored of ["applied", "interviewing", "offer", "rejected"] as const) {
    assert.equal(sentOn(stored, day), day);
  }
  assert.equal(sentOn("applied", null), null);
});

test("only a job applied to with no resume lacks one", () => {
  const sentResume = { id: "r", name: "Main", format: "pdf" };
  for (const storedStage of ["applied", "interviewing", "offer", "rejected"] as const) {
    assert.equal(lacksResume({ storedStage, sentResume: null }), true);
    assert.equal(lacksResume({ storedStage, sentResume }), false);
  }
  for (const storedStage of ["saved", "in_progress", "queued", "needs_you"] as const) {
    assert.equal(lacksResume({ storedStage, sentResume: null }), false);
  }
});
