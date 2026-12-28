import assert from "node:assert/strict";
import { test } from "node:test";

import { currentRow } from "./current-row.ts";

const rows = [
  { href: "/home" },
  { href: "/auto-apply" },
  { href: "/resumes", also: ["/cover-letters", "/auto-apply/info"] },
  { href: "/profile" },
];

test("a row owns its path and the pages under it", () => {
  assert.equal(currentRow(rows, "/home"), 0);
  assert.equal(currentRow(rows, "/profile"), 3);
  assert.equal(currentRow(rows, "/auto-apply/swipe"), 1);
  assert.equal(currentRow(rows, "/resumes/abc"), 2);
});

test("the row naming the longest part of the path wins", () => {
  assert.equal(currentRow(rows, "/auto-apply/info/files"), 2);
  assert.equal(currentRow(rows, "/auto-apply"), 1);
});

test("no row owns another page, and an exact row owns only its own", () => {
  assert.equal(currentRow(rows, "/auto-applying"), -1);
  assert.equal(currentRow([{ href: "/c", exact: true }], "/c/jobs"), -1);
  assert.equal(currentRow([{ action: () => {} }], "/c"), -1);
});
