import assert from "node:assert/strict";
import { test } from "node:test";

import { orderedSuggestions, resumeFields, resumeKey, scoreBand } from "./ats-score.ts";

test("a score reads as strong, fair or weak", () => {
  assert.equal(scoreBand(80).label, "Strong Match");
  assert.equal(scoreBand(79).tone, "warning");
  assert.equal(scoreBand(59).tone, "danger");
});

test("a picker value round-trips to the request's fields", () => {
  assert.deepEqual(resumeFields(resumeKey({ kind: "built", id: "a" })), { built_resume_id: "a" });
  assert.deepEqual(resumeFields(resumeKey({ kind: "uploaded", id: "b" })), { resume_id: "b" });
  assert.deepEqual(resumeFields(""), {});
});

test("high suggestions come first, the model's after the rules'", () => {
  const ordered = orderedSuggestions([
    { priority: "low", text: "c", by: "rules" },
    { priority: "high", text: "b", by: "model" },
    { priority: "high", text: "a", by: "rules" },
  ]);
  assert.deepEqual(
    ordered.map((s) => s.text),
    ["a", "b", "c"],
  );
});
