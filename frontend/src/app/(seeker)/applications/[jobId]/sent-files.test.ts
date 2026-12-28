import assert from "node:assert/strict";
import { test } from "node:test";

import { sentFiles } from "./sent-files.ts";

const APPLIED = "2026-12-01T12:00:00Z";
const file = (id: string, created_at: string) => ({ id, created_at });

test("a resume picked days after applying shows the day of the application", () => {
  const picked = file("a", "2026-12-20T09:00:00Z");
  assert.deepEqual(sentFiles([picked], "a", APPLIED), [file("a", APPLIED)]);
});

test("a pick that was replaced later is not a sent resume", () => {
  const wrong = file("a", "2026-12-20T09:00:00Z");
  const right = file("b", "2026-12-20T10:00:00Z");
  assert.deepEqual(sentFiles([right, wrong], "b", APPLIED), [file("b", APPLIED)]);
  assert.deepEqual(sentFiles([right, wrong], null, APPLIED), []);
});

test("what went out before or with the application stays as it was", () => {
  const before = file("a", "2026-11-30T12:00:00Z");
  const seconds = file("b", "2026-12-01T12:00:02Z");
  assert.deepEqual(sentFiles([seconds, before], "a", APPLIED), [seconds, before]);
});

test("a job not applied to keeps every file", () => {
  const sent = [file("a", "2026-12-20T09:00:00Z")];
  assert.deepEqual(sentFiles(sent, null, null), sent);
});
