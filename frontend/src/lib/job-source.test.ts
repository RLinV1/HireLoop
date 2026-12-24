import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { hiddenSitesError, SITE_OPTIONS, siteLabel, toggleSite } from "./job-source.ts";

const link = "https://recruiting.paylocity.com/1";

test("names the job's site, and the list it was found through", () => {
  assert.equal(siteLabel({ apply_url: link, site: "paylocity" }), "Paylocity");
  assert.equal(
    siteLabel({ apply_url: link, site: "successfactors", source: null }),
    "SuccessFactors",
  );
  assert.equal(
    siteLabel({ apply_url: link, site: "paylocity", source: "simplify" }),
    "Paylocity · via Simplify",
  );
  assert.equal(siteLabel({ apply_url: link, site: "jobright", source: "jobright" }), "Jobright");
  assert.equal(siteLabel({ apply_url: link, site: "company" }), "Company Site");
});

test("no usable link, or an API that names no site, shows none", () => {
  assert.equal(siteLabel({ apply_url: "not a link", site: "company" }), null);
  assert.equal(siteLabel({ apply_url: link }), null);
});

test("offers exactly the sites the API knows", () => {
  const python = readFileSync(
    new URL("../../../backend/app/services/job_sites.py", import.meta.url),
    "utf8",
  );
  const literal = python.match(/JobSiteKey = Literal\[([^\]]*)\]/)?.[1] ?? "";
  const keys = [...literal.matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(SITE_OPTIONS.map((o) => o.value).sort(), keys.sort());
});

test("turning a site off and on again leaves the list as it was, in the options' order", () => {
  assert.deepEqual(toggleSite(["lever", "workday"], "ashby"), ["ashby", "lever", "workday"]);
  assert.deepEqual(toggleSite(toggleSite(["lever", "workday"], "lever"), "lever"), [
    "lever",
    "workday",
  ]);
});

test("refuses a choice that would hide every job", () => {
  const all = SITE_OPTIONS.map((o) => o.value);
  assert.equal(hiddenSitesError([]), null);
  assert.equal(hiddenSitesError(all), "Keep at least one job site ticked.");
  assert.equal(
    hiddenSitesError(all.filter((s) => s !== "simplify")),
    "Keep at least one site besides Simplify ticked.",
  );
  assert.equal(hiddenSitesError(all.filter((s) => s !== "simplify" && s !== "jobright")), null);
});
