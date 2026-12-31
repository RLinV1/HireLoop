import assert from "node:assert/strict";
import { test } from "node:test";

import { guessColumns, parseCsv, previewRows, readDay, readStage } from "./import-csv.ts";

const TODAY = "2026-12-30";
const preview = (csv: string, tracked: { company: string; role: string }[] = []) => {
  const table = parseCsv(csv);
  return previewRows(table, guessColumns(table[0]), tracked, TODAY);
};

test("quotes, line breaks in a cell, semicolons, tabs and a byte order mark", () => {
  assert.deepEqual(parseCsv('\uFEFFa,b\r\n"x, ""y""","1\n2"\r\n\r\n'), [
    ["a", "b"],
    ['x, "y"', "1\n2"],
  ]);
  assert.deepEqual(parseCsv("a;b\n1,5;2"), [
    ["a", "b"],
    ["1,5", "2"],
  ]);
  assert.deepEqual(parseCsv("a\tb\n1\t2"), [
    ["a", "b"],
    ["1", "2"],
  ]);
});

test("the columns of other trackers are found by name", () => {
  const all = { company: 0, title: 1, url: 2, stage: 3, appliedOn: 4 };
  for (const headers of [
    ["Company Name", "Job Title", "Job URL", "Status", "Applied Date"],
    ["Company", "Role", "Link", "List", "Date Applied"],
    ["employer", "position", "job_posting_url", "Application Status", "applied_at"],
  ])
    assert.deepEqual(guessColumns(headers), all, headers.join());
  assert.equal(guessColumns(["Company", "Notes"]).url, null);
});

test("a stage in another tracker's words", () => {
  const read = (text: string) => readStage(text, false);
  assert.equal(read("Bookmarked"), "saved");
  assert.equal(read("Not Applied"), "saved");
  assert.equal(read("Applied"), "applied");
  assert.equal(read("No Response"), "applied");
  assert.equal(read("Phone Screen"), "interviewing");
  assert.equal(read("Negotiating"), "offer");
  assert.equal(read("Not Selected"), "rejected");
  assert.equal(readStage("", true), "applied");
  assert.equal(readStage("", false), "saved");
});

test("dates in the shapes sheets use, and never a day that does not exist", () => {
  assert.equal(readDay("2026-10-07T23:30:00Z", false), "2026-10-07");
  assert.equal(readDay("10/7/2026", false), "2026-10-07");
  assert.equal(readDay("7/10/26", true), "2026-10-07");
  assert.equal(readDay("Oct 7th, 2026", false), "2026-10-07");
  for (const bad of ["", "soon", "2/30/2026", "13/13/2026"])
    assert.equal(readDay(bad, false), null);
});

test("one day over 12 shows the whole column is day first", () => {
  const rows = preview(
    "Company,Title,Link,Applied\nA,x,https://a.com/1,5/10/2026\nB,y,https://a.com/2,25/10/2026",
  );
  assert.deepEqual(
    rows.map((row) => row.appliedOn),
    ["2026-10-05", "2026-10-25"],
  );
});

test("rows that cannot or need not be added say why", () => {
  const rows = preview(
    [
      "Company,Title,Link,Stage",
      "Acme,Engineer,https://a.com/1,Applied",
      "Acme,Engineer II,https://a.com/1,Applied",
      "ACME,  data   analyst,https://a.com/3,Applied",
      ",Cook,https://a.com/4,Applied",
      "Beta,Cook,see email,Applied",
      "Beta,Cook,javascript:alert(1),Applied",
    ].join("\n"),
    [{ company: "Acme", role: "Data Analyst" }],
  );
  assert.deepEqual(
    rows.map((row) => row.skip),
    [
      null,
      "Twice in this file",
      "Already on your Tracker",
      "No company or title",
      "No web link",
      "No web link",
    ],
  );
  assert.equal(rows[0].line, 2);
});

test("HireLoop's own Export CSV reads back", () => {
  const [row] = preview(
    "Company,Title,Location,Stage,Saved,Applied,Link,Resume Sent\r\n'=Acme,Engineer,NYC,Interviewing,2026-10-01,2026-10-07,https://a.com/1,Main\r\n",
  );
  assert.deepEqual(row, {
    line: 2,
    company: "=Acme",
    title: "Engineer",
    url: "https://a.com/1",
    stage: "interviewing",
    appliedOn: "2026-10-07",
    skip: null,
  });
});
