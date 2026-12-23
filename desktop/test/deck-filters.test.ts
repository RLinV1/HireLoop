import { test } from "node:test";
import assert from "node:assert/strict";
import {
  cleanFilters,
  filterCount,
  filterQuery,
  MAX_PLACES,
  NO_FILTERS,
  payLabel,
  payUnits,
  placeChoices,
  seasonLabel,
  shownChoices,
  withJobTypes,
} from "../src/core/deck-filters.ts";

test("only known options survive, in the option order", () => {
  assert.deepEqual(cleanFilters({ workStyles: ["onsite", "moon", "remote"], jobTypes: "full_time", visa: "yes" }), {
    ...NO_FILTERS,
    workStyles: ["remote", "onsite"],
  });
  assert.deepEqual(cleanFilters(null), NO_FILTERS);
  assert.deepEqual(cleanFilters({ experience: ["new_grad"], visa: true }).visa, true);
});

test("an older app's saved filters still read", () => {
  assert.deepEqual(cleanFilters({ workStyles: ["remote"], jobTypes: [], experience: [], visa: false }), {
    ...NO_FILTERS,
    workStyles: ["remote"],
  });
});

test("places, roles and seasons keep only the API's patterns, sorted, up to its caps", () => {
  const f = cleanFilters({
    places: ["US-CA", "US", "us", "US-CALIF", "../x", "US", 7],
    roles: ["software_engineer", "Software Engineer", "a".repeat(65), "x"],
    startTerms: ["summer-2027", "2028", "someday-2027", "summer-1999"],
  });
  assert.deepEqual(f.places, ["US", "US-CA"]);
  assert.deepEqual(f.roles, ["software_engineer", "x"]);
  assert.deepEqual(f.startTerms, ["2028", "summer-2027"]);
  const many = Array.from({ length: 80 }, (_, i) => `U${String.fromCharCode(65 + (i % 26))}-${i}`);
  assert.equal(cleanFilters({ places: many }).places.length, MAX_PLACES);
});

test("a saved pay must be a whole number in range, by the hour or the year", () => {
  assert.deepEqual(cleanFilters({ pay: { min: 25, per: "hour" } }).pay, { min: 25, per: "hour" });
  for (const bad of [
    { min: 0, per: "hour" },
    { min: 2.5, per: "hour" },
    { min: 20_000_000, per: "year" },
    { min: 25, per: "week" },
    "25",
  ]) {
    assert.equal(cleanFilters({ pay: bad }).pay, null);
  }
});

test("query parameters repeat for several, in a fixed order", () => {
  assert.deepEqual(
    filterQuery({
      ...NO_FILTERS,
      places: ["US-NY", "US"],
      roles: ["software_engineer"],
      workStyles: ["remote", "hybrid"],
      jobTypes: ["internship"],
      experience: ["new_grad"],
      pay: { min: 35, per: "hour" },
      startTerms: ["summer-2027"],
      visa: true,
    }),
    [
      ["location", "US"],
      ["location", "US-NY"],
      ["role", "software_engineer"],
      ["work_style", "remote"],
      ["work_style", "hybrid"],
      ["job_type", "internship"],
      ["experience", "new_grad"],
      ["min_pay", "35"],
      ["pay_per", "hour"],
      ["start_term", "summer-2027"],
      ["visa", "sponsors"],
    ],
  );
  assert.deepEqual(filterQuery(NO_FILTERS), []);
  assert.equal(
    filterCount({ ...NO_FILTERS, places: ["US"], workStyles: ["remote"], pay: { min: 25, per: "hour" }, visa: true }),
    4,
  );
});

test("Salary offers the units the job types are paid in, and drops a pay that no longer fits", () => {
  assert.deepEqual(payUnits([]), ["hour", "year"]);
  assert.deepEqual(payUnits(["internship"]), ["hour"]);
  assert.deepEqual(payUnits(["full_time"]), ["year"]);
  assert.deepEqual(payUnits(["internship", "full_time"]), ["hour", "year"]);
  const hourly = { ...NO_FILTERS, pay: { min: 25, per: "hour" as const } };
  assert.equal(withJobTypes(hourly, ["full_time"]).pay, null);
  assert.deepEqual(withJobTypes(hourly, ["internship"]).pay, { min: 25, per: "hour" });
});

test("labels read as the Jobs page's", () => {
  assert.equal(payLabel({ min: 25, per: "hour" }), "$25+/hr");
  assert.equal(payLabel({ min: 120_000, per: "year" }), "$120k+/yr");
  assert.equal(payLabel({ min: 1500, per: "year" }), "$1,500+/yr");
  assert.equal(seasonLabel("summer-2027"), "Summer 2027");
  assert.equal(seasonLabel("2028"), "2028 (Season Not Stated)");
});

test("a picked choice is always on screen, past the short list or gone from the server", () => {
  const options = placeChoices(
    Array.from({ length: 15 }, (_, i) => ({
      code: `US-${String.fromCharCode(65 + i)}A`,
      label: `S${i}`,
      jobs: 100 - i,
    })),
  );
  assert.equal(options[0].label, "S0, US");
  const shown = shownChoices(options, ["US-OA", "CA-ON"], 12);
  assert.equal(shown.length, 14);
  assert.deepEqual(
    shown.slice(12).map((o) => o.value),
    ["US-OA", "CA-ON"],
  );
  assert.equal(shownChoices(options, [], null).length, 15);
});
