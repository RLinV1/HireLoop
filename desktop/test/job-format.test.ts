import { test } from "node:test";
import assert from "node:assert/strict";
import { jobFacts, pay, posted } from "../src/core/job-format.ts";
import type { JobCard } from "../src/core/models.ts";

const card = (extra: Partial<JobCard> = {}): JobCard => ({ id: "1", title: "Engineer", company: "Acme", ...extra });

test("pay", () => {
  assert.equal(pay(card()), null);
  assert.equal(pay(card({ salary_min: 120000, salary_max: 150000, salary_period: "year" })), "$120k to $150k a year");
  assert.equal(pay(card({ salary: 45, salary_period: "hour" })), "$45 an hour");
  assert.equal(pay(card({ salary_min: 1500.5, salary_currency: "EUR" })), "EUR 1.5k");
  assert.equal(pay(card({ salary_min: 50, salary_max: 50 })), "$50");
  assert.equal(pay(card({ salary_max: 22.5 })), "$22.50");
});

test("posted", () => {
  const today = new Date(2026, 11, 22, 15, 0);
  assert.equal(posted("2026-12-22", today), "Posted today");
  assert.equal(posted("2026-12-21", today), "Posted yesterday");
  assert.equal(posted("2026-12-19", today), "Posted 3 days ago");
  assert.equal(posted("2026-12-02", today), "Posted Dec 2");
  assert.equal(posted(null, today), null);
  assert.equal(posted("garbage-123", today), null);
});

test("facts leave empty lines out", () => {
  const today = new Date(2026, 11, 22);
  assert.deepEqual(
    jobFacts(
      card({ location_label: "New York, NY", work_style: "hybrid", job_type: "full_time", posted_at: "2026-12-22" }),
      today,
    ),
    ["New York, NY · Hybrid", "Full time", "Posted today"],
  );
  assert.deepEqual(jobFacts(card(), today), []);
});

test("a card names the posting's site as the web app's does", async () => {
  const { jobSite, jobFacts } = await import("../src/core/job-format.ts");
  assert.equal(jobSite("https://boards.greenhouse.io/acme/jobs/1"), "Greenhouse");
  assert.equal(jobSite("https://acme.wd5.myworkdayjobs.com/x"), "Workday");
  assert.equal(jobSite("https://jobs.lever.co/acme/1"), "Lever");
  assert.equal(jobSite("https://careers.acme.com/1"), "Company Site");
  assert.equal(jobSite("https://notgreenhouse.io/1"), "Company Site");
  assert.equal(jobSite("javascript:alert(1)"), null);
  assert.equal(jobSite("not a link"), null);
  assert.equal(jobSite(undefined), null);
  const facts = jobFacts(
    {
      id: "1",
      title: "T",
      company: "C",
      apply_url: "https://jobs.ashbyhq.com/acme/1",
      posted_at: new Date().toISOString(),
    },
    new Date(),
  );
  assert.equal(facts.at(-1), "Posted today · Ashby");
});
