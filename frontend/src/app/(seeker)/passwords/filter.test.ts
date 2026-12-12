import assert from "node:assert/strict";
import { test } from "node:test";

import { accountName, filterAccounts, siteDomain } from "./filter.ts";

const rows = [
  { label: "Acme", site: "acme.wd5.myworkdayjobs.com", login: "me@example.com" },
  { label: "", site: "careers-globex.icims.com", login: "ray@mail.test" },
  { label: "Initech", site: "initech.taleo.net", login: "me@example.com" },
];

test("a blank search keeps every row", () => {
  assert.equal(filterAccounts(rows, "   ").length, 3);
});

test("search matches name, site and email in any case", () => {
  assert.deepEqual(
    filterAccounts(rows, "ACME").map((r) => r.site),
    ["acme.wd5.myworkdayjobs.com"],
  );
  assert.deepEqual(
    filterAccounts(rows, "icims").map((r) => r.site),
    ["careers-globex.icims.com"],
  );
  assert.equal(filterAccounts(rows, "me@example").length, 2);
});

test("every word must match", () => {
  assert.deepEqual(
    filterAccounts(rows, "me@example taleo").map((r) => r.label),
    ["Initech"],
  );
  assert.equal(filterAccounts(rows, "acme taleo").length, 0);
});

test("a row's name is its label, else its site", () => {
  assert.equal(accountName(rows[0]), "Acme");
  assert.equal(accountName(rows[1]), "careers-globex.icims.com");
});

test("siteDomain finds the registered domain", () => {
  assert.equal(siteDomain("acme.wd5.myworkdayjobs.com"), "myworkdayjobs.com");
  assert.equal(siteDomain("https://www.acme.com/careers"), "acme.com");
  assert.equal(siteDomain("jobs.acme.co.uk"), "acme.co.uk");
  assert.equal(siteDomain("localhost"), null);
});
