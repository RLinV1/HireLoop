import assert from "node:assert/strict";
import { test } from "node:test";

import { oneCardEach, openingsKey, openingsLeft, type Opening } from "./openings.ts";

const opening = (id: string): Opening => ({
  id,
  apply_url: `https://job-boards.greenhouse.io/kong/jobs/${id}`,
  posted_at: null,
});
const FOUR = ["a", "b", "c", "d"].map(opening);
const kong = (id: string) => ({ id, openings: FOUR, openings_total: 4 });
const alone = (id: string) => ({ id, openings: null, openings_total: null });

test("a job with one opening has no key; several openings share their first one's", () => {
  assert.equal(openingsKey(alone("x")), null);
  assert.equal(openingsKey({ id: "x" }), null);
  assert.equal(openingsKey(kong("c")), "a");
  assert.equal(openingsKey(kong("a")), openingsKey(kong("d")));
});

test("the first opening met is the card, in the list's order", () => {
  const shown = oneCardEach([alone("x"), kong("b"), kong("a"), alone("y"), kong("d")]);
  assert.deepEqual(
    shown.map((job) => job.id),
    ["x", "b", "y"],
  );
});

test("a page loaded later leaves out openings the pages above it show", () => {
  const seen = new Set<string>();
  assert.deepEqual(
    oneCardEach([kong("a"), alone("x")], seen).map((job) => job.id),
    ["a", "x"],
  );
  assert.deepEqual(
    oneCardEach([kong("b"), alone("y"), kong("c")], seen).map((job) => job.id),
    ["y"],
  );
});

test("an opening that left the feed leaves the count, down to a lone card", () => {
  assert.deepEqual(
    openingsLeft(kong("a"), () => false),
    { list: FOUR, total: 4 },
  );
  assert.deepEqual(
    openingsLeft(kong("b"), (id) => id === "a"),
    { list: FOUR.slice(1), total: 3 },
  );
  assert.equal(
    openingsLeft(kong("d"), (id) => id !== "d"),
    null,
  );
  assert.equal(
    openingsLeft(alone("x"), () => false),
    null,
  );
});

test("openings past the named ones still count", () => {
  const many = { id: "a", openings: FOUR, openings_total: 30 };
  assert.deepEqual(
    openingsLeft(many, (id) => id === "b"),
    { list: [FOUR[0], FOUR[2], FOUR[3]], total: 29 },
  );
});
