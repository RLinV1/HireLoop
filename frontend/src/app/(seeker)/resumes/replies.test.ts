import assert from "node:assert/strict";
import { test } from "node:test";

import { countText, MIN_TO_COMPARE, resumeLabel, tooEarly } from "./replies.ts";

test("a row below the minimum shows counts only", () => {
  const applications = MIN_TO_COMPARE - 1;
  assert.equal(tooEarly(applications), true);
  assert.equal(countText(2, applications), "2");
});

test("a row at the minimum shows the count with its percentage", () => {
  assert.equal(tooEarly(MIN_TO_COMPARE), false);
  assert.equal(countText(2, MIN_TO_COMPARE), "2 (40%)");
  assert.equal(countText(0, 8), "0 (0%)");
});

test("each kind of row is named", () => {
  assert.equal(resumeLabel({ kind: "resume", name: "Backend" }), "Backend");
  assert.equal(resumeLabel({ kind: "tailored", name: null }), "Tailored for a job");
  assert.equal(resumeLabel({ kind: "deleted", name: "Old" }), "Old (deleted)");
  assert.equal(resumeLabel({ kind: "none", name: null }), "No resume recorded");
});
