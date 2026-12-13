// node --test .github/scripts/dedupe-release-notes.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { dedupeNotes, dedupeChangelog } from "./dedupe-release-notes.mjs";

const sha = (c) => c.repeat(40);
const line = (text, c) =>
  `* ${text} ([${c.repeat(7)}](https://github.com/o/r/commit/${sha(c)}))`;

// a: a merge commit that brought in b and c. d: a plain commit.
const git = {
  parents: (s) =>
    s === sha("a")
      ? [sha("e"), sha("c")]
      : s === sha("f")
        ? [sha("e"), sha("9")]
        : [sha("e")],
  branchCommits: (s) =>
    s === sha("a")
      ? new Set([sha("b"), sha("c")])
      : s === sha("f")
        ? new Set([sha("9")])
        : new Set(),
};

test("drops a merge commit's copy of a change", () => {
  const notes = [
    "### Features",
    "",
    line("**ext:** pick the resume", "a"),
    line("**ext:** pick the resume", "b"),
  ].join("\n");
  assert.equal(
    dedupeNotes(notes, git),
    ["### Features", "", line("**ext:** pick the resume", "b")].join("\n"),
  );
});

test("drops a merge commit's summary when its branch's commits are listed", () => {
  const notes = [line("revamp the brand", "a"), line("new logo", "c")].join(
    "\n",
  );
  assert.equal(dedupeNotes(notes, git), line("new logo", "c"));
});

test("keeps a merge commit whose branch adds no other line", () => {
  const notes = [line("only change", "f"), line("other", "d")].join("\n");
  assert.equal(dedupeNotes(notes, git), notes);
});

test("lists the same text once, ignoring a pull request number", () => {
  const withRef = `* fix it ([#9](https://github.com/o/r/issues/9)) ([ddddddd](https://github.com/o/r/commit/${sha("d")}))`;
  const notes = [withRef, line("fix it", "b")].join("\n");
  assert.equal(dedupeNotes(notes, git), withRef);
});

test("leaves notes with no repeats alone", () => {
  const notes = [line("one", "b"), line("two", "d"), "", "---", "text"].join(
    "\n",
  );
  assert.equal(dedupeNotes(notes, git), notes);
});

test("only touches the newest CHANGELOG entry", () => {
  const old = [
    "## [0.1.0](x) (2026-01-01)",
    "",
    line("same", "b"),
    line("same", "d"),
  ].join("\n");
  const cl = [
    "# Changelog",
    "",
    "## [0.2.0](x) (2026-02-01)",
    "",
    line("new", "a"),
    line("new", "b"),
    "",
    old,
  ].join("\n");
  assert.equal(
    dedupeChangelog(cl, git),
    [
      "# Changelog",
      "",
      "## [0.2.0](x) (2026-02-01)",
      "",
      line("new", "b"),
      "",
      old,
    ].join("\n"),
  );
});
