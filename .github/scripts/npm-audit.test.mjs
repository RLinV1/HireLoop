import { test } from "node:test";
import assert from "node:assert/strict";
import { judge } from "./npm-audit.mjs";

const advisory = (id, severity = "high") => ({
  title: `About ${id}`,
  severity,
  url: `https://github.com/advisories/${id}`,
});
const report = (...via) => ({ vulnerabilities: { tar: { severity: "high", via } } });

test("a high or critical advisory fails, a lower one does not", () => {
  const found = judge(report(advisory("GHSA-a"), advisory("GHSA-b", "critical"), advisory("GHSA-c", "moderate")), "", "2027-01-01");
  assert.deepEqual(found.failing.map(({ id }) => id), ["GHSA-a", "GHSA-b"]);
});

test("a skip holds through its last day and then ends", () => {
  const skips = "GHSA-a=2027-01-22";
  assert.deepEqual(judge(report(advisory("GHSA-a")), skips, "2027-01-22").failing, []);
  const after = judge(report(advisory("GHSA-a")), skips, "2027-01-23");
  assert.deepEqual(after.failing.map(({ id }) => id), ["GHSA-a"]);
  assert.deepEqual(after.ended, ["GHSA-a=2027-01-22"]);
});

test("a skip covers its own advisory only", () => {
  const found = judge(report(advisory("GHSA-a"), advisory("GHSA-b")), "GHSA-a=2027-01-22", "2027-01-01");
  assert.deepEqual(found.failing.map(({ id }) => id), ["GHSA-b"]);
});

test("a package that only depends on a vulnerable one adds nothing", () => {
  const nested = report(advisory("GHSA-a"));
  nested.vulnerabilities.builder = { severity: "high", via: ["tar"] };
  assert.equal(judge(nested, "", "2027-01-01").failing.length, 1);
});

test("a skip with no proper last day is refused", () => {
  for (const skip of ["GHSA-a", "GHSA-a=soon", "GHSA-a=2027-1-2"]) {
    assert.throws(() => judge(report(), skip, "2027-01-01"), /last day/);
  }
});

test("an answer with no result is an error, never a pass", () => {
  assert.throws(() => judge({ error: { code: "ENOAUDIT" } }, "", "2027-01-01"), /no result/);
});
