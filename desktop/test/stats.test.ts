import { test } from "node:test";
import assert from "node:assert/strict";
import { computeStats, percent } from "../src/core/stats.ts";
import type { Application } from "../src/core/models.ts";

const app = (stage: string, applied_at: string | null = null): Application => ({
  job: { id: stage + Math.random(), title: "Engineer", company: "Acme" },
  stage,
  added_at: "2026-12-01T00:00:00Z",
  applied_at,
});

test("counts every stage", () => {
  const today = new Date(2026, 11, 22, 12); // a Tuesday
  const s = computeStats(
    [
      app("queued"),
      app("queued"),
      app("needs_you"),
      app("in_progress"),
      app("skipped"),
      app("saved"),
      app("applied", "2026-12-21T12:00:00Z"),
      app("interviewing", "2026-12-10T12:00:00Z"),
      app("rejected", "2026-11-01T12:00:00Z"),
      app("offer", null),
    ],
    today,
  );
  assert.equal(s.queued, 2);
  assert.equal(s.needsYou, 1);
  // A saved job counts as In progress, as in the web app's Tracker.
  assert.equal(s.inProgress, 2);
  assert.equal(s.skipped, 1);
  assert.equal(s.applied, 4);
  assert.equal(s.appliedLast7Days, 1);
  assert.equal(s.responseRate, 3 / 4);
  assert.equal(s.interviewRate, 2 / 4);
  assert.equal(s.weeks.length, 8);
  assert.equal(s.weeks[7].start, "2026-12-21");
  assert.equal(s.weeks[7].applied, 1);
  assert.equal(s.weeks[5].start, "2026-12-07");
  assert.equal(s.weeks[5].applied, 1);
});

test("no applications: no rates", () => {
  const s = computeStats([], new Date(2026, 11, 20)); // a Sunday
  assert.equal(s.responseRate, null);
  assert.equal(percent(s.responseRate), "None yet");
  assert.equal(s.weeks[7].start, "2026-12-14");
  assert.equal(percent(0.426), "43%");
});
