import assert from "node:assert/strict";
import { test } from "node:test";

import { bestToKeep, siteOf, type DuplicateJob } from "./duplicates.ts";

const job = (id: string, more: Partial<DuplicateJob> = {}): DuplicateJob => ({
  id,
  title: "Engineer",
  company: "Loop",
  location: null,
  posted_at: null,
  apply_url: "https://example.com/1",
  source: null,
  open: true,
  added_by_hand: false,
  merged: false,
  people: 0,
  ...more,
});

test("the job picked first is open, on the Jobs page and from the employer's board", () => {
  assert.equal(bestToKeep([job("closed", { open: false, people: 9 }), job("open")]), "open");
  assert.equal(
    bestToKeep([job("hand", { added_by_hand: true, people: 9 }), job("listed")]),
    "listed",
  );
  assert.equal(bestToKeep([job("list", { source: "jobright", people: 9 }), job("board")]), "board");
  assert.equal(bestToKeep([job("few", { people: 1 }), job("many", { people: 2 })]), "many");
});

test("a job already deleted is never picked", () => {
  assert.equal(bestToKeep([job("gone", { merged: true, people: 9 }), job("left")]), "left");
  assert.equal(bestToKeep([job("gone", { merged: true })]), null);
});

test("a link that is no address names no site", () => {
  assert.equal(siteOf("https://www.example.com/a"), "example.com");
  assert.equal(siteOf(""), "");
});
