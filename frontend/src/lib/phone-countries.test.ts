import assert from "node:assert/strict";
import { test } from "node:test";

import { codeOf, phoneCountry, suggestPhoneCountries } from "./phone-countries.ts";

const names = (typed: string) => suggestPhoneCountries(typed).map((c) => c.name);

test("a country is found by its name, its short name or its code", () => {
  assert.equal(names("uk")[0], "United Kingdom (+44)");
  assert.equal(names("U.S.")[0], "United States (+1)");
  assert.deepEqual(names("united k"), ["United Kingdom (+44)"]);
  assert.ok(names("korea").includes("South Korea (+82)"));
  assert.deepEqual(names("+44"), ["United Kingdom (+44)"]);
  assert.ok(names("1").includes("Canada (+1)") && names("1").includes("United States (+1)"));
  assert.deepEqual(names("atlantis"), []);
  assert.ok(names("").length > 150, "every country, to browse");
});

test("what is saved is the country with its code, or the code alone", () => {
  assert.equal(phoneCountry("Canada (+1)"), "Canada (+1)");
  assert.equal(phoneCountry("canada"), "Canada (+1)");
  assert.equal(phoneCountry("UK"), "United Kingdom (+44)");
  assert.equal(phoneCountry("44"), "+44");
  assert.equal(phoneCountry("  "), null);
  assert.equal(phoneCountry("Atlantis"), "invalid");
  assert.equal(phoneCountry("Canada (+44)"), "invalid");
});

test("the code in a saved phone country", () => {
  assert.equal(codeOf("Canada (+1)"), "+1");
  assert.equal(codeOf("+44"), "+44");
  assert.equal(codeOf(null), null);
});
