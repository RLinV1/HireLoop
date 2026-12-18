import assert from "node:assert/strict";
import { test } from "node:test";

import { jobSource } from "./job-source.ts";

test("names the site a posting's link is on", () => {
  assert.equal(jobSource("https://jobs.ashbyhq.com/quora/1"), "Ashby");
  assert.equal(jobSource("https://acme.wd5.myworkdayjobs.com/en-US/Careers/job/1"), "Workday");
  assert.equal(jobSource("https://job-boards.greenhouse.io/acme/jobs/1"), "Greenhouse");
  assert.equal(jobSource("https://eeho.fa.us2.oraclecloud.com/hcmUI/job/1"), "Oracle");
  assert.equal(jobSource("https://lifeattiktok.com/search/1"), "TikTok");
  assert.equal(jobSource("https://jobright.ai/jobs/info/1"), "Jobright");
});

test("a company's own site is Company Site, even when its name ends like a system's", () => {
  assert.equal(jobSource("https://careers.cintas.com/job/1"), "Company Site");
  assert.equal(jobSource("https://jobs.clever.co/1"), "Company Site");
});

test("a link that is not one names nothing", () => {
  assert.equal(jobSource("not a link"), null);
});
