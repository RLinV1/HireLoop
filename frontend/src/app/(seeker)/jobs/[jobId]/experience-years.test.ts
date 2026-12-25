import assert from "node:assert/strict";
import { test } from "node:test";

import { statesYears } from "./experience-years.ts";

test("a range or floor that starts at the minimum already states it", () => {
  for (const summary of [
    "0-10+ years of experience",
    "0 – 2 years of experience",
    "0+ years of experience",
    "0 years of experience",
  ]) {
    assert.ok(statesYears(summary, 0), summary);
  }
  assert.ok(statesYears("1 year of experience", 1));
});

test("another number or a ceiling does not", () => {
  for (const summary of [
    "3-5 years of experience",
    "Up to 0 years of experience",
    "10+ years of experience",
    "AI production experience",
  ]) {
    assert.ok(!statesYears(summary, 0), summary);
  }
});
