import assert from "node:assert/strict";
import { test } from "node:test";

import type { JobListing } from "../../jobs/listings.ts";
import { cardFacts, cardPay, dragSpeed, keyWay, THROW, throwWay } from "./card.ts";

const bare: JobListing = {
  id: "a",
  title: "Engineer",
  company: "Acme",
  apply_url: "https://example.com/1",
  experience_level: null,
  work_style: null,
  location: null,
  location_label: null,
  posted_at: null,
  logo_url: null,
  job_type: null,
  salary: null,
  salary_min: null,
  salary_max: null,
  salary_currency: null,
  salary_period: null,
  min_years_experience: null,
  start_term: null,
  sponsorship: null,
  auto_apply: true,
};

const labels = (job: Partial<JobListing>) =>
  cardFacts({ ...bare, ...job }).map((fact) => fact.label);

test("a job that states nothing has no chips and no pay", () => {
  assert.deepEqual(labels({}), []);
  assert.equal(cardPay(bare), null);
});

test("stated facts become chips in reading order", () => {
  const posted = new Date(Date.now() - 3 * 86_400_000).toISOString();
  assert.deepEqual(
    labels({
      location_label: "Austin, TX",
      work_style: "hybrid",
      job_type: "full_time",
      min_years_experience: 2,
      experience_level: "experienced",
      sponsorship: "no_sponsorship",
      posted_at: posted,
      site: "greenhouse",
    }),
    [
      "Austin, TX",
      "Hybrid",
      "Full-Time",
      "2+ yrs exp",
      "Experienced",
      "No Visa Sponsorship",
      "Posted 3d ago",
      "Company Job Board · Greenhouse",
    ],
  );
});

test("an internship shows its start term, not years, and Remote is said once", () => {
  assert.deepEqual(
    labels({
      location: "Remote",
      work_style: "remote",
      job_type: "internship",
      start_term: "Summer 2027",
      min_years_experience: 1,
    }),
    ["Remote", "Internship", "Start in Summer 2027"],
  );
});

test("pay shows when the posting states it", () => {
  assert.equal(
    cardPay({
      ...bare,
      salary_min: 40,
      salary_max: 55,
      salary_currency: "USD",
      salary_period: "hour",
    }),
    "$40 - $55/hr",
  );
});

test("a drag throws only past the threshold, to the side it went", () => {
  assert.equal(throwWay(THROW + 1), "right");
  assert.equal(throwWay(-THROW - 1), "left");
  assert.equal(throwWay(THROW), null);
  assert.equal(throwWay(-THROW), null);
  assert.equal(throwWay(0), null);
});

test("a quick flick swipes before the threshold; a tap or a pull back does not", () => {
  assert.equal(throwWay(50, 1), "right");
  assert.equal(throwWay(-50, -1), "left");
  assert.equal(throwWay(50, 0.2), null);
  assert.equal(throwWay(10, 3), null);
  assert.equal(throwWay(50, -1), null);
  assert.equal(throwWay(THROW + 1, -1), null);
});

test("a drag's speed is its last moments, and a pause before letting go is slow", () => {
  assert.equal(dragSpeed([], 0), 0);
  const quick = [
    { x: 0, at: 0 },
    { x: 10, at: 400 },
    { x: 60, at: 450 },
  ];
  assert.equal(dragSpeed(quick, 450), 1);
  assert.equal(dragSpeed(quick, 700), 0);
});

test("a plain arrow key swipes once; a held key or a shortcut never does", () => {
  const key = {
    key: "ArrowLeft",
    repeat: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    shiftKey: false,
  };
  assert.equal(keyWay(key), "left");
  assert.equal(keyWay({ ...key, key: "ArrowRight" }), "right");
  assert.equal(keyWay({ ...key, key: "ArrowDown" }), null);
  for (const held of ["repeat", "altKey", "ctrlKey", "metaKey", "shiftKey"])
    assert.equal(keyWay({ ...key, [held]: true }), null, held);
});
