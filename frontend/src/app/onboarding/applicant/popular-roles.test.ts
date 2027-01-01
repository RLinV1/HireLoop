import assert from "node:assert/strict";
import { test } from "node:test";

import type { FeedFilters } from "@/app/(seeker)/jobs/filter-query";

import {
  hasMoreRole,
  MORE_ROLES,
  offeredRoles,
  POPULAR_ROLES,
  roleTiles,
} from "./popular-roles.ts";
import { previewJobs } from "./preview-jobs.ts";

const option = (value: string) => ({ value, label: value });
const all = [...POPULAR_ROLES, ...MORE_ROLES];

test("the first tiles reach past tech and are few enough for a short window", () => {
  for (const slug of ["nurse", "teacher", "accountant", "marketing_specialist"])
    assert.ok(POPULAR_ROLES.includes(slug), slug);
  assert.ok(POPULAR_ROLES.length <= 10);
  assert.equal(new Set(all).size, all.length);
});

test("tiles keep the list's own order, the popular one", () => {
  const roles = ["software_engineer", "nurse", "bank_teller", "consultant", "accountant"].map(
    option,
  );
  const values = (more: boolean) => roleTiles(roles, more).map((role) => role.value);
  assert.deepEqual(values(false), ["software_engineer", "nurse", "accountant"]);
  assert.deepEqual(values(true), ["software_engineer", "nurse", "accountant", "consultant"]);
});

test("a role picked from the second set opens it", () => {
  assert.equal(hasMoreRole(["nurse"]), false);
  assert.equal(hasMoreRole(["nurse", "consultant"]), true);
});

test("every tile's preview has employers of its own", () => {
  const none = {
    places: [],
    near: null,
    miles: 50,
    workStyles: [],
    customRoles: [],
    levels: [],
    jobTypes: [],
    sites: [],
    postedWithin: null,
    minPay: null,
    maxPay: null,
    payPer: "year",
    startTerms: [],
    visa: null,
    autoApply: false,
    aiTraining: false,
  } satisfies Omit<FeedFilters, "roles">;
  const same = (value: string) => value;
  const labels = { role: same, place: same, jobType: same, workplace: same };
  const shown = (slug: string) => previewJobs({ ...none, roles: [slug] }, labels);
  const general = shown("astronaut");
  for (const slug of all) {
    const jobs = shown(slug);
    assert.equal(jobs.length, 3, slug);
    assert.notDeepEqual(
      jobs.map((job) => job.company),
      general.map((job) => job.company),
      slug,
    );
    assert.notDeepEqual(
      jobs.map((job) => job.title.split(", ")[1]),
      general.map((job) => job.title.split(", ")[1]),
      slug,
    );
  }
});

test("the tiles come from every role, so a role with no posting today still shows", () => {
  const every = [
    { value: "software_engineer", label: "Software Engineer", jobs: 40 },
    { value: "accountant", label: "Accountant", jobs: 0 },
    { value: "nurse", label: "Nurse", jobs: 0 },
    { value: "teacher", label: "Teacher", jobs: 0 },
  ];
  const withJobs = every.filter((role) => role.jobs > 0);
  const tiles = roleTiles(offeredRoles(every, withJobs), false).map((role) => role.label);
  assert.deepEqual(tiles, ["Software Engineer", "Accountant", "Nurse", "Teacher"]);
});

test("without the full role list, the roles with postings are offered", () => {
  const withJobs = [option("software_engineer")];
  assert.deepEqual(offeredRoles([], withJobs), withJobs);
});
