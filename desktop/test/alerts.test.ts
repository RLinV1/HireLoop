import { test } from "node:test";
import assert from "node:assert/strict";
import { alertFor, countsOf, failureLine, statusLines, summary } from "../src/core/alerts.ts";
import type { Application } from "../src/core/models.ts";

const app = (stage: string): Application => ({
  job: { id: stage + Math.random(), title: "Engineer", company: "Acme" },
  stage,
  added_at: "2026-12-01T00:00:00Z",
});

test("counts the queue and what needs the applicant", () => {
  assert.deepEqual(countsOf([app("queued"), app("queued"), app("needs_you"), app("applied")]), {
    queued: 2,
    needsYou: 1,
  });
  assert.deepEqual(countsOf([]), { queued: 0, needsYou: 0 });
});

test("tells only when more jobs need the applicant than before", () => {
  assert.equal(alertFor(null, { queued: 0, needsYou: 3 }), null);
  assert.equal(alertFor({ queued: 0, needsYou: 2 }, { queued: 0, needsYou: 2 }), null);
  assert.equal(alertFor({ queued: 0, needsYou: 2 }, { queued: 0, needsYou: 1 }), null);
  assert.equal(alertFor({ queued: 1, needsYou: 0 }, { queued: 0, needsYou: 1 })?.title, "An application needs you");
  assert.equal(alertFor({ queued: 3, needsYou: 1 }, { queued: 0, needsYou: 3 })?.title, "3 applications need you");
});

test("the summary line", () => {
  assert.equal(summary(null), "Checking your queue…");
  assert.equal(summary({ queued: 1, needsYou: 0 }), "1 job in your queue");
  assert.equal(summary({ queued: 4, needsYou: 2 }), "4 jobs in your queue · 2 need you");
});

const at = (ms: number) => `t${ms}`;

test("a failed look says so, and when the counts are from", () => {
  assert.equal(failureLine(null, 5, at), null);
  assert.equal(failureLine("unreachable", null, at), "Couldn't reach your server");
  assert.equal(failureLine("unreachable", 5, at), "Couldn't reach your server · last checked t5");
  assert.equal(failureLine("error", 5, at), "Couldn't check your queue · last checked t5");
});

test("the tray's status lines: counts, then the failure until a look works", () => {
  const counts = { queued: 2, needsYou: 1 };
  assert.deepEqual(statusLines(null, null, null, at), ["Checking your queue…"]);
  assert.deepEqual(statusLines(counts, null, 5, at), ["2 jobs in your queue · 1 need you"]);
  assert.deepEqual(statusLines(counts, "unreachable", 5, at), [
    "2 jobs in your queue · 1 need you",
    "Couldn't reach your server · last checked t5",
  ]);
  // No counts yet and the first look failed: never "Checking your queue…" forever.
  assert.deepEqual(statusLines(null, "unreachable", null, at), ["Couldn't reach your server"]);
});
