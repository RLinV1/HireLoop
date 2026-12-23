import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanFilters, filterCount, filterQuery, NO_FILTERS } from "../src/core/deck-filters.ts";

test("only known options survive, in the option order", () => {
  assert.deepEqual(cleanFilters({ workStyles: ["onsite", "moon", "remote"], jobTypes: "full_time", visa: "yes" }), {
    workStyles: ["remote", "onsite"],
    jobTypes: [],
    experience: [],
    visa: false,
  });
  assert.deepEqual(cleanFilters(null), NO_FILTERS);
  assert.deepEqual(cleanFilters({ experience: ["new_grad"], visa: true }).visa, true);
});

test("query parameters repeat for several", () => {
  assert.deepEqual(
    filterQuery({ workStyles: ["remote", "hybrid"], jobTypes: ["internship"], experience: ["new_grad"], visa: true }),
    [
      ["work_style", "remote"],
      ["work_style", "hybrid"],
      ["job_type", "internship"],
      ["experience", "new_grad"],
      ["visa", "sponsors"],
    ],
  );
  assert.deepEqual(filterQuery(NO_FILTERS), []);
  assert.equal(filterCount({ workStyles: ["remote"], jobTypes: [], experience: ["new_grad"], visa: true }), 3);
});
