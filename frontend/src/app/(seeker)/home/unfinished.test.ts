import assert from "node:assert/strict";
import { test } from "node:test";

import { missingFromProfile } from "./unfinished.ts";

const EMPTY = {
  phone_number: null,
  location: null,
  linkedin_url: null,
  github_url: null,
  portfolio_url: null,
};
const labels = (...args: Parameters<typeof missingFromProfile>) =>
  missingFromProfile(...args).map((m) => m.label);

test("a new account is missing every basic an application asks for", () => {
  assert.deepEqual(labels(EMPTY, { work_authorized_us: null, needs_sponsorship: null }), [
    "Phone Number",
    "Location",
    "LinkedIn",
    "Work Authorization",
    "Visa Sponsorship",
  ]);
});

test("a finished profile is missing nothing, with any one link and a No as an answer", () => {
  const profile = {
    ...EMPTY,
    phone_number: "5555550100",
    location: "Austin, TX",
    github_url: "https://github.com/example",
  };
  assert.deepEqual(labels(profile, { work_authorized_us: "no", needs_sponsorship: "no" }), []);
});

test("answers that did not load are never called missing", () => {
  assert.deepEqual(labels(EMPTY, null), ["Phone Number", "Location", "LinkedIn"]);
});
