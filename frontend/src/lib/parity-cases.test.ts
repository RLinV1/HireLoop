import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import { trackerStage } from "../app/(seeker)/applications/tracker-stage.ts";
import { payUnits, seasonLabel } from "../app/(seeker)/jobs/filter-query.ts";
import { siteLabel } from "./job-source.ts";

const cases = JSON.parse(
  readFileSync(new URL("../../../shared/parity-cases.json", import.meta.url), "utf8"),
);

test("the website gives the answers the phone apps are held to", () => {
  for (const c of cases.salary_units) assert.deepEqual(payUnits(c.job_types), c.units);
  for (const c of cases.start_dates) assert.equal(seasonLabel(c.value), c.label);
  for (const c of cases.site_names) assert.equal(siteLabel(c), c.label);
  for (const c of cases.tracker_stages) assert.equal(trackerStage(c.stage), c.group);
});
