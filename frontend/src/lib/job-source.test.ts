import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  creditLink,
  hiddenSourcesError,
  SITE_OPTIONS,
  siteLabel,
  toggleSource,
} from "./job-source.ts";

const link = "https://recruiting.paylocity.com/1";

test("names the job's site, and the list it was found through", () => {
  assert.equal(siteLabel({ apply_url: link, site: "paylocity" }), "Company Job Board · Paylocity");
  assert.equal(
    siteLabel({ apply_url: link, site: "successfactors", source: null }),
    "Company Job Board · SuccessFactors",
  );
  assert.equal(
    siteLabel({ apply_url: link, site: "paylocity", source: "simplify" }),
    "Simplify · Paylocity",
  );
  assert.equal(siteLabel({ apply_url: link, site: "jobright", source: "jobright" }), "Jobright");
  assert.equal(siteLabel({ apply_url: link, site: "company" }), "Company Job Board · Company Site");
});

test("credits the lists whose license asks for it", () => {
  assert.equal(creditLink("coawp"), "https://coawp.com");
  assert.equal(creditLink("careerkernel"), "https://careerkernel.io");
  assert.equal(creditLink("simplify"), null);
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
  assert.deepEqual([...SITE_OPTIONS.map((o) => o.value), "boards"].sort(), keys.sort());
});

test("turning a source off and on again leaves the list as it was, in the options' order", () => {
  assert.deepEqual(toggleSource(["jobright"], "boards"), ["boards", "jobright"]);
  assert.deepEqual(toggleSource(toggleSource(["jobright"], "simplify"), "simplify"), ["jobright"]);
});

test("refuses to turn every source off", () => {
  assert.equal(hiddenSourcesError([]), null);
  assert.equal(hiddenSourcesError(["boards", "simplify"]), null);
  assert.equal(
    hiddenSourcesError([
      "boards",
      "simplify",
      "speedyapply",
      "coawp",
      "careerkernel",
      "jobright",
      "usajobs",
    ]),
    "Keep at least one job source on.",
  );
});
