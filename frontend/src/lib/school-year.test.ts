import assert from "node:assert/strict";
import { test } from "node:test";

import { schoolYear, shownSchool } from "./school-year.ts";

const school = (end_month: string | null) => ({ section: "education", end_month });
const job = { section: "experience", end_month: "2030-05" };
const today = new Date(2026, 9, 26);

test("class year counts the school years left to graduation", () => {
  assert.equal(schoolYear([school("2027-05")], today, {}).classYear, "Senior");
  assert.equal(schoolYear([school("2028-05")], today, {}).classYear, "Junior");
  assert.equal(schoolYear([school("2028-12")], today, {}).classYear, "Junior");
  assert.equal(schoolYear([school("2030-05")], today, {}).classYear, "Freshman");
  assert.equal(schoolYear([school("2026-05")], today, {}).classYear, "Graduate");
});

test("the latest education entry decides, and other sections are ignored", () => {
  const year = schoolYear([school("2024-05"), job, school("2028-05")], today, {});
  assert.equal(year.graduation, "2028-05");
  assert.equal(schoolYear([job], today, {}).graduation, null);
});

test("returns to school when graduation is after the latest end date", () => {
  assert.equal(
    schoolYear([school("2028-05")], today, { latest_end: "2027-08-15" }).returnsToSchool,
    true,
  );
  assert.equal(
    schoolYear([school("2027-05")], today, { latest_end: "2027-08-15" }).returnsToSchool,
    false,
  );
});

test("without an end date the latest term's end decides", () => {
  const terms = { available_terms: ["summer 2027", "fall 2027"] };
  assert.equal(schoolYear([school("2028-05")], today, terms).returnsToSchool, true);
  assert.equal(schoolYear([school("2027-12")], today, terms).returnsToSchool, false);
  assert.equal(schoolYear([school("2028-05")], today, {}).returnsToSchool, null);
});

const uploaded = (id: string, primary = false) => ({ id, primary });
const held = (title: string, end_month: string | null, ...resume_ids: string[]) => ({
  section: "education",
  title,
  end_month,
  resume_ids,
});

test("the primary resume's school shows over a later one on another resume", () => {
  const entries = [held("Other", "2029-05", "b"), held("Primary", "2027-05", "a")];
  assert.equal(shownSchool(entries, [uploaded("b"), uploaded("a", true)])?.title, "Primary");
});

test("the latest of the primary resume's own schools shows", () => {
  const entries = [held("Old", "2023-05", "a"), held("New", "2027-05", "a")];
  assert.equal(shownSchool(entries, [uploaded("a", true)])?.title, "New");
});

test("with no school on the primary resume, or no primary, the latest school shows", () => {
  const entries = [held("Old", "2023-05", "b"), held("New", "2027-05")];
  assert.equal(shownSchool(entries, [uploaded("a", true), uploaded("b")])?.title, "New");
  assert.equal(shownSchool(entries, [uploaded("b")])?.title, "New");
  assert.equal(shownSchool([], []), undefined);
});
