import assert from "node:assert/strict";
import { test } from "node:test";

import {
  defaultSortCookie,
  freshAddress,
  readDefaultSort,
  savedDefaultSort,
} from "./default-sort.ts";
import { NO_FILTERS } from "./filter-query.ts";

const REMOTE = { ...NO_FILTERS, workStyles: ["remote" as const] };

test("Best Match is the order until another is saved", () => {
  for (const value of [undefined, null, "", "oldest"])
    assert.equal(readDefaultSort(value), "match");
  assert.equal(readDefaultSort("newest"), "newest");
});

test("the saved order is read back from the browser's cookies", () => {
  const kept = defaultSortCookie("newest").split(";")[0];
  assert.equal(savedDefaultSort(`a=1; ${kept}; b=2`), "newest");
  assert.equal(savedDefaultSort("a=1"), "match");
});

test("a fresh visit opens in the saved order, with the saved filters", () => {
  assert.equal(freshAddress({}, REMOTE, "newest"), "/jobs?sort=newest&work_style=remote");
  assert.equal(freshAddress({}, null, "newest"), "/jobs?sort=newest");
  assert.equal(freshAddress({}, REMOTE, "match"), "/jobs?sort=match&work_style=remote");
  assert.equal(freshAddress({}, null, "match"), null);
  assert.equal(freshAddress({}, NO_FILTERS, "match"), null);
});

test("a link with filters and no order keeps its filters and takes the saved order", () => {
  assert.equal(
    freshAddress({ work_style: "remote" }, null, "newest"),
    "/jobs?sort=newest&work_style=remote",
  );
  assert.equal(freshAddress({ work_style: "remote" }, null, "match"), null);
});

test("an address that names an order keeps it", () => {
  assert.equal(freshAddress({ sort: "match" }, REMOTE, "newest"), null);
  assert.equal(freshAddress({ view: "recommended" }, REMOTE, "newest"), null);
});
