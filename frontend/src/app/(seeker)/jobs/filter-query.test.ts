import assert from "node:assert/strict";
import { test } from "node:test";

import {
  facetsOn,
  payUnits,
  filtersFromPreferences,
  filtersQuery,
  hidesSites,
  NO_FILTERS,
  pickCities,
  pickLocations,
  pickPlaces,
  preferencesBody,
  queryParams,
  readFilters,
  roleOptions,
  roleValues,
  splitRoleValues,
  tidyCustomRoles,
} from "./filter-query.ts";

test("no picks count none", () => {
  assert.equal(facetsOn(NO_FILTERS), 0);
});

test("a facet counts once, whatever it holds", () => {
  assert.equal(facetsOn({ ...NO_FILTERS, places: ["US-CA", "US-NY"], roles: ["designer"] }), 2);
});

test("salary is one facet, either end of it", () => {
  assert.equal(facetsOn({ ...NO_FILTERS, minPay: 30 }), 1);
  assert.equal(facetsOn({ ...NO_FILTERS, minPay: 30, maxPay: 50 }), 1);
});

test("the panel's own facets count too", () => {
  assert.equal(
    facetsOn({
      ...NO_FILTERS,
      postedWithin: 7,
      startTerms: ["summer-2027"],
      visa: "sponsors",
      autoApply: true,
      aiTraining: true,
    }),
    5,
  );
});

test("a custom role is one Role filter with the picked roles", () => {
  assert.equal(facetsOn({ ...NO_FILTERS, roles: ["designer"], customRoles: ["UX Researcher"] }), 1);
  assert.equal(facetsOn({ ...NO_FILTERS, customRoles: ["UX Researcher"] }), 1);
});

test("custom roles are kept as the API takes them", () => {
  assert.deepEqual(
    tidyCustomRoles([
      " UX Researcher ",
      "ux researcher",
      "x",
      "--",
      "a".repeat(61),
      "Game Designer",
    ]),
    ["UX Researcher", "Game Designer"],
  );
  assert.equal(
    tidyCustomRoles(["Role A", "Role B", "Role C", "Role D", "Role E", "Role F"]).length,
    5,
  );
});

test("custom roles round-trip through the address and the saved preferences", () => {
  const filters = { ...NO_FILTERS, roles: ["software_engineer"], customRoles: ["UX Researcher"] };
  const query = filtersQuery(filters);
  assert.equal(query, "?role=software_engineer&custom_role=UX+Researcher");
  const params: Record<string, string[]> = {};
  for (const [k, v] of new URLSearchParams(query)) (params[k] ??= []).push(v);
  assert.deepEqual(readFilters(params).customRoles, ["UX Researcher"]);
  assert.deepEqual(preferencesBody(filters).custom_role, ["UX Researcher"]);
  assert.deepEqual(filtersFromPreferences(preferencesBody(filters)).customRoles, ["UX Researcher"]);
  // None typed: the key is left out, so an older API still takes the body.
  assert.equal("custom_role" in preferencesBody(NO_FILTERS), false);
});

test("a Role picker holds custom roles beside the slugs and gives them back", () => {
  const values = roleValues({ roles: ["software_engineer"], customRoles: ["UX Researcher"] });
  assert.deepEqual(values, ["software_engineer", "custom:UX Researcher"]);
  assert.deepEqual(
    roleOptions(
      [{ value: "software_engineer", label: "Software Engineer" }],
      ["UX Researcher"],
    ).map((o) => o.label),
    ["UX Researcher", "Software Engineer"],
  );
  assert.deepEqual(splitRoleValues(values), {
    roles: ["software_engineer"],
    customRoles: ["UX Researcher"],
  });
});

test("each job type offers the pay units it is paid in, and a mix offers all of them", () => {
  assert.deepEqual(payUnits([]), ["hour", "year"]);
  assert.deepEqual(payUnits(["internship"]), ["hour"]);
  assert.deepEqual(payUnits(["part_time"]), ["hour"]);
  assert.deepEqual(payUnits(["internship", "part_time"]), ["hour"]);
  assert.deepEqual(payUnits(["full_time"]), ["year"]);
  assert.deepEqual(payUnits(["contract"]), ["hour", "year"]);
  assert.deepEqual(payUnits(["internship", "full_time"]), ["hour", "year"]);
  assert.deepEqual(payUnits(["full_time", "part_time"]), ["hour", "year"]);
});

test("Date Posted offers 24 hours to the Jobs page's two weeks", () => {
  for (const days of [1, 3, 7, 14]) {
    assert.equal(readFilters({ posted_within: String(days) }).postedWithin, days);
  }
});

test("a Date Posted past the two-week window reads as none", () => {
  assert.equal(readFilters({ posted_within: "30" }).postedWithin, null);
});

test("Date Posted goes into the query as days", () => {
  assert.equal(filtersQuery({ ...NO_FILTERS, postedWithin: 3 }), "?posted_within=3");
});

test("job sites round-trip through the address, and unknown ones are dropped", () => {
  const filters = readFilters({ job_site: ["simplify", "monster", "boards", "paylocity"] });
  assert.deepEqual(filters.sites, ["simplify", "paylocity"]);
  assert.equal(filtersQuery(filters), "?job_site=simplify&job_site=paylocity");
  assert.equal(facetsOn(filters), 1);
  assert.equal("job_site" in preferencesBody(filters), false);
});

test("says sites are hidden only when the setting applies to the list", () => {
  const saved = { hidden_job_sites: ["simplify"] };
  assert.equal(hidesSites(saved, NO_FILTERS), true);
  assert.equal(hidesSites(saved, { ...NO_FILTERS, sites: ["lever"] }), false);
  assert.equal(hidesSites({ hidden_job_sites: [] }, NO_FILTERS), false);
  assert.equal(hidesSites(null, NO_FILTERS), false);
});

test("a saved search brings back the same filters", () => {
  const filters = {
    ...NO_FILTERS,
    places: ["US-CA", "US-NY"],
    customRoles: ["R&D Engineer"],
    minPay: 30,
    payPer: "hour" as const,
    postedWithin: 7,
    autoApply: true,
    aiTraining: true,
  };
  const kept = filtersQuery(filters).slice(1);
  assert.deepEqual(readFilters(queryParams(kept)), filters);
});

test("cities and their distance are written and read back", () => {
  const filters = { ...NO_FILTERS, near: ["New York, NY", "Boston, MA"], miles: 200 };
  assert.equal(filtersQuery(filters), "?near=New+York%2C+NY&near=Boston%2C+MA&miles=200");
  assert.deepEqual(readFilters(queryParams(filtersQuery(filters))), filters);
});

test("the city alone is a distance of its own", () => {
  const filters = { ...NO_FILTERS, near: ["Boston, MA"], miles: 0 };
  assert.deepEqual(readFilters(queryParams(filtersQuery(filters))), filters);
});

test("a distance with no city is no filter", () => {
  assert.equal(filtersQuery({ ...NO_FILTERS, miles: 200 }), "");
  assert.equal(facetsOn({ ...NO_FILTERS, miles: 200 }), 0);
});

test("a city the API would refuse is dropped, and an odd distance reads as the default", () => {
  assert.deepEqual(readFilters({ near: ["New York", "Paris, France"] }).near, []);
  assert.equal(readFilters({ near: "Austin, TX", miles: "9999" }).miles, NO_FILTERS.miles);
  const many = Array.from({ length: 12 }, (_, i) => `City${i}, TX`);
  assert.equal(readFilters({ near: many }).near.length, 10);
});

test("cities are part of the one Location filter", () => {
  assert.equal(facetsOn({ ...NO_FILTERS, near: ["Austin, TX"], places: ["US-NY"] }), 1);
});

test("picking a city narrows its state and country to it, and leaves other states", () => {
  const filters = { ...NO_FILTERS, places: ["US-NY", "US-CA", "US", "ZZ"] };
  assert.deepEqual(pickCities(filters, ["New York, NY"]), {
    near: ["New York, NY"],
    places: ["US-CA", "ZZ"],
  });
});

test("taking a city off leaves the states as they stand", () => {
  const filters = { ...NO_FILTERS, near: ["Boston, MA", "Austin, TX"], places: ["US-NY"] };
  assert.deepEqual(pickCities(filters, ["Austin, TX"]), {
    near: ["Austin, TX"],
    places: ["US-NY"],
  });
});

test("ticking a state widens its cities back to it", () => {
  const filters = { ...NO_FILTERS, near: ["New York, NY", "Boston, MA"] };
  assert.deepEqual(pickPlaces(filters, ["US-NY"]), { near: ["Boston, MA"], places: ["US-NY"] });
  assert.deepEqual(pickPlaces(filters, ["US"]).near, filters.near);
});

test("one list of picks holds cities, states and countries", () => {
  const filters = { ...NO_FILTERS, near: ["Boston, MA"], places: ["US-NY", "CA"] };
  assert.deepEqual(pickLocations(filters, ["US-NY", "CA", "Boston, MA", "New York, NY"]), {
    near: ["Boston, MA", "New York, NY"],
    places: ["CA"],
  });
  assert.deepEqual(pickLocations(filters, ["US-NY", "CA", "Boston, MA", "US-MA"]), {
    near: [],
    places: ["US-NY", "CA", "US-MA"],
  });
  assert.deepEqual(pickLocations(filters, ["US-NY", "CA"]), {
    near: [],
    places: ["US-NY", "CA"],
  });
});

test("a city is not saved as a preference, which the API would refuse", () => {
  const body = preferencesBody({ ...NO_FILTERS, near: ["Austin, TX"] });
  assert.equal("near" in body || "miles" in body, false);
});
