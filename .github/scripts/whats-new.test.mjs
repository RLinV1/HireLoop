import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addRelease,
  noteLine,
  noteProblem,
  releaseEntry,
} from "./whats-new.mjs";

const bullet = (text, number) =>
  `* ${text} ([#${number}](https://github.com/o/r/issues/${number})) ([aaaaaaa](https://github.com/o/r/commit/${"a".repeat(40)}))`;
const heading =
  "## [0.20.0](https://github.com/o/r/compare/a...b) (2026-12-29)";

test("reads the What's New line, bold, curly quote and CRLF included", () => {
  assert.equal(
    noteLine("## What\r\n\r\nWhat's New: Swipe is faster.\r\n"),
    "Swipe is faster.",
  );
  assert.equal(
    noteLine("**What’s New:** Swipe is faster."),
    "Swipe is faster.",
  );
  assert.equal(noteLine("We say what's new: nothing"), null);
  assert.equal(noteLine("What's New:\n\nNext paragraph"), null);
  assert.equal(noteLine(null), null);
});

test("a feature needs a line, and none counts as one", () => {
  assert.match(noteProblem("feat(web): add a page", "Body"), /What's New:/);
  assert.match(noteProblem("feat!: drop a page", ""), /What's New:/);
  assert.equal(noteProblem("feat: add a page", "What's New: none"), null);
  assert.equal(
    noteProblem("feat: add a page", "What's New: A new page."),
    null,
  );
});

test("a bug fix needs a line too, and none counts as one", () => {
  assert.match(noteProblem("fix(web): a typo", ""), /bug fix/);
  assert.match(noteProblem("fix!: a typo", null), /What's New:/);
  assert.equal(noteProblem("fix(web): a typo", "What's New: none"), null);
});

test("other pull requests may leave the line out, but not make it too long", () => {
  assert.equal(noteProblem("docs: a typo", ""), null);
  assert.equal(noteProblem("chore: release 0.20.0", null), null);
  assert.match(
    noteProblem("fix: a typo", `What's New: ${"a".repeat(241)}`),
    /240/,
  );
});

test("a release takes its pull requests' lines, bug fixes apart, each once", () => {
  const bodies = {
    1: "What's New: Fills emailed codes.",
    2: "What's New: none",
    3: "What's New: Forms keep your address.",
    4: "",
    5: "What's New: Fills emailed codes.",
  };
  const section = [
    heading,
    "### Fixes",
    bullet("**web:** keep the address", 3),
    bullet("a quiet fix", 4),
    "### Features",
    bullet("**extension:** fill codes", 1),
    bullet("codes on the live site", 5),
    bullet("**infra:** new disk", 2),
  ].join("\n");
  assert.deepEqual(
    releaseEntry(section, (n) => bodies[n]),
    {
      version: "0.20.0",
      date: "2026-12-29",
      changes: ["Fills emailed codes."],
      fixes: ["Forms keep your address."],
    },
  );
});

test("a feature with no line falls back to its title", () => {
  const section = [
    heading,
    "### Features",
    bullet("**web:** add a page", 1),
  ].join("\n");
  assert.deepEqual(releaseEntry(section, () => "").changes, ["Add a page."]);
});

test("the pull request is the last number, not an issue its title names", () => {
  const row = bullet("say when a job closed", 9).replace(
    "closed (",
    "closed ([#7](https://github.com/o/r/issues/7)) (",
  );
  const section = [heading, "### Features", row].join("\n");
  assert.deepEqual(
    releaseEntry(section, (n) =>
      n === 9 ? "What's New: Closed jobs say so." : "",
    ).changes,
    ["Closed jobs say so."],
  );
});

test("a release with nothing to name says so", () => {
  const section = [heading, "### Fixes", bullet("a quiet fix", 4)].join("\n");
  assert.deepEqual(releaseEntry(section, () => "").changes, [
    "Fixes and small improvements.",
  ]);
});

test("a release of fixes alone still has a headline", () => {
  const section = [heading, "### Fixes", bullet("a crash", 4)].join("\n");
  assert.deepEqual(
    releaseEntry(section, () => "What's New: The Jobs page no longer crashes."),
    {
      version: "0.20.0",
      date: "2026-12-29",
      changes: ["Fixes and small improvements."],
      fixes: ["The Jobs page no longer crashes."],
    },
  );
});

test("a release lists at most five changes", () => {
  const section = [
    heading,
    "### Features",
    ...[1, 2, 3, 4, 5, 6].map((n) => bullet(`thing ${n}`, n)),
  ].join("\n");
  assert.equal(
    releaseEntry(section, (n) => `What's New: Thing ${n}.`).changes.length,
    5,
  );
});

test("the newest release goes on top and replaces its earlier draft", () => {
  const old = { version: "0.19.0", date: "2026-12-29", changes: ["Old."] };
  const draft = { version: "0.20.0", date: "2026-12-29", changes: ["Draft."] };
  const final = { ...draft, changes: ["Final."] };
  assert.deepEqual(addRelease([draft, old], final), [final, old]);
});
