import assert from "node:assert/strict";
import { test } from "node:test";

import { changedStages, needsRedraw } from "./live-stages.ts";

test("a job the extension submitted in another tab is a change", () => {
  const moved = changedStages({ a: "queued", b: "saved" }, { a: "applied", b: "saved" }, null, 100);
  assert.deepEqual(moved, { a: "applied" });
});

test("a new application and one taken out are changes", () => {
  assert.deepEqual(changedStages({ a: "queued" }, { b: "applied" }, null, 100), {
    a: null,
    b: "applied",
  });
});

test("an answer asked for before the user's own change never undoes it", () => {
  const changes = { a: { stage: "saved" as const, at: 100 } };
  assert.deepEqual(changedStages({}, { a: "queued" }, changes, 100), {});
  assert.deepEqual(changedStages({}, { a: "applied" }, changes, 101), { a: "applied" });
});

test("the user's own change is not told again", () => {
  const changes = { a: { stage: "queued" as const, at: 50 } };
  assert.deepEqual(changedStages({}, { a: "queued" }, changes, 100), {});
});

test("only pages the server draws from applications are drawn again", () => {
  for (const path of ["/applications", "/applications/1", "/auto-apply", "/home"]) {
    assert.equal(needsRedraw(path), true, path);
  }
  for (const path of ["/jobs", "/resumes/1", "/profile"])
    assert.equal(needsRedraw(path), false, path);
});
