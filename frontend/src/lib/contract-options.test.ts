import assert from "node:assert/strict";
import { test } from "node:test";

import { FILTER_KEYS } from "../app/(seeker)/jobs/filter-query.ts";
import contract from "./app-contract.ts";
import { contractFilter, filterOptions } from "./contract-options.ts";

test("the contract lists every filter the Jobs page writes, but the one the deck always has on and the city the phones lack", () => {
  const params = contract.filters.flatMap((f) =>
    f.kind === "pay" ? [f.param, f.max_param, f.unit_param] : [f.param],
  );
  assert.deepEqual(
    [...new Set(params), "auto_apply", "near", "miles"].sort(),
    [...FILTER_KEYS].sort(),
  );
});

test("hands out a filter's choices in the contract's order", () => {
  assert.deepEqual(filterOptions("work_style"), [
    { value: "onsite", label: "On-Site" },
    { value: "hybrid", label: "Hybrid" },
    { value: "remote", label: "Remote" },
  ]);
  assert.equal(contractFilter("custom_role").max, 5);
});
