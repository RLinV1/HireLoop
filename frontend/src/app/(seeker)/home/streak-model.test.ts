import assert from "node:assert/strict";
import test from "node:test";

import { buildGrid, dayMs, monthLabels, recentWeeks, weeksThatFit } from "./streak-model.ts";

const year = buildGrid([{ date: "2026-12-28", count: 3 }], dayMs("2026-12-30"));

test("a narrow card shows fewer weeks so a day stays readable", () => {
  const weeks = weeksThatFit(288);
  assert.ok(288 / weeks >= 12);
  assert.ok(weeks >= 18);
});

test("a wide card has room for the whole year", () => {
  assert.ok(weeksThatFit(760) >= year.weeks);
  assert.equal(recentWeeks(year.cells, year.weeks, weeksThatFit(760)).cells, year.cells);
});

test("the weeks shown are the last ones, whole, ending today", () => {
  const shown = recentWeeks(year.cells, year.weeks, 20);
  assert.equal(shown.weeks, 20);
  assert.deepEqual([shown.cells[0].week, shown.cells[0].day], [0, 0]);
  const last = shown.cells.at(-1)!;
  assert.deepEqual([last.date, last.week], ["2026-12-30", 19]);
  assert.equal(shown.cells.find((cell) => cell.count)?.date, "2026-12-28");
  assert.equal(monthLabels(shown.cells, shown.weeks).at(-1)?.label, "Dec");
});
