import assert from "node:assert/strict";
import { test } from "node:test";

import type { Application } from "../tracker.ts";
import { exportFileName, toCsv } from "./export-csv.ts";

const LABELS = {
  in_progress: "In Progress",
  applied: "Applied",
  interviewing: "Interviewing",
  offer: "Offer",
  rejected: "Rejected",
};

const app = (over: Partial<Application> = {}): Application => ({
  id: "1",
  role: "Engineer",
  company: "Acme",
  logoUrl: null,
  stage: "in_progress",
  storedStage: "saved",
  match: null,
  savedOn: new Date(2026, 9, 7, 23, 30).toISOString(),
  appliedOn: null,
  events: [],
  ...over,
});

const lines = (apps: Application[]) => toCsv(apps, LABELS).slice(1).split("\r\n");

test("a byte order mark, the columns and CRLF rows", () => {
  const csv = toCsv([app()], LABELS);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.equal(
    csv.slice(1),
    "Company,Title,Location,Stage,Saved,Applied,Link,Resume Sent,Notes\r\n" +
      "Acme,Engineer,,In Progress,2026-10-07,,,,\r\n",
  );
});

test("every field, with dates on the viewer's own day", () => {
  const row = lines([
    app({
      stage: "applied",
      appliedOn: new Date(2026, 9, 8, 0, 15).toISOString(),
      location: "Austin, TX +1 more",
      places: ["Austin, TX", "Remote"],
      postingHref: "https://example.com/apply",
      sentResume: { id: "r", name: "Main Résumé", format: "pdf" },
      notes: "Lee referred me\n$55/hour",
    }),
  ])[1];
  assert.equal(
    row,
    'Acme,Engineer,"Austin, TX; Remote",Applied,2026-10-07,2026-10-08,https://example.com/apply,Main Résumé,"Lee referred me\n$55/hour"',
  );
});

test("commas, quotes and newlines are quoted", () => {
  const row = toCsv([app({ company: 'A "B", C', role: "one\ntwo" })], LABELS);
  assert.ok(row.includes('"A ""B"", C","one\ntwo",'));
});

test("text a spreadsheet would run as a formula is prefixed", () => {
  for (const start of ["=", "+", "-", "@", "\t", "\r", "\n", " =", "＝"]) {
    const csv = toCsv([app({ company: `${start}1` })], LABELS);
    assert.match(csv.split("\r\n")[1], /^"?'/);
  }
});

test("rows keep the order given", () => {
  const rows = lines([app({ company: "B" }), app({ company: "A" })]);
  assert.deepEqual(
    rows.slice(1, 3).map((row) => row[0]),
    ["B", "A"],
  );
});

test("the file is named for the viewer's today", () => {
  assert.equal(
    exportFileName(new Date(2026, 0, 5, 23, 59)),
    "hireloop-applications-2026-01-05.csv",
  );
});
