import assert from "node:assert/strict";
import { test } from "node:test";

import {
  changesExisting,
  hasChanges,
  headerSummary,
  importSummary,
  readingNote,
} from "./import-summary.ts";

test("the note names what the header added, in the profile's order", () => {
  assert.equal(
    headerSummary({
      added: { phone_number: "(631) 555-0100", location: "Stony Brook, NY" },
      offers: [],
      overflow: false,
    }),
    "Added your phone and location to your profile.",
  );
  assert.equal(
    headerSummary({
      added: { github_url: "https://github.com/x", phone_number: "1", resume_header_extra: "x" },
      offers: [],
      overflow: false,
    }),
    "Added your phone, GitHub and additional header line to your profile.",
  );
});

test("more header text than fits points at the Header panel", () => {
  assert.equal(
    headerSummary({ added: {}, offers: [], overflow: true }),
    "We found more header text than fits. Add it in the Header panel.",
  );
});

test("a header that changed nothing says nothing", () => {
  assert.equal(headerSummary({ added: {}, offers: [], overflow: false }), "");
  assert.equal(headerSummary(undefined), "");
});

test("the note says who read the resume, and why the rules did", () => {
  assert.equal(
    readingNote({ read_by: "model", read_model: "qwen3.5:4b" }),
    "Read with AI (qwen3.5:4b).",
  );
  assert.equal(readingNote({ read_by: "model" }), "Read with AI.");
  assert.equal(
    readingNote({ read_by: "parser", read_reason: "model_unavailable" }),
    "Read by rules only, because no AI model answered. Check Settings > AI Models.",
  );
  assert.equal(
    readingNote({ read_by: "parser", read_reason: "something_new" }),
    "Read by rules only.",
  );
});

const NONE = { entries: [], skills_added: [], skills_removed: [] };
const IMPORT = {
  found: 3,
  entries_added: 3,
  skills_added: 2,
  entries_replaced: 0,
  skills_replaced: 0,
  read_by: "parser" as const,
  uses_left: 1,
};
const entry = (kind: "added" | "updated" | "removed") => ({
  kind,
  section: "experience" as const,
  section_name: null,
  title: "Intern",
  organization: "Acme",
  fields: [],
  bullets: [],
  kept: false,
});

test("an import that changed nothing never says it added entries", () => {
  assert.equal(hasChanges(NONE), false);
  assert.equal(hasChanges(undefined), false);
  assert.equal(
    importSummary({ ...IMPORT, changes: NONE }, "new.pdf"),
    "Everything in new.pdf is already in your Experiences. Read by rules only.",
  );
});

test("an import with changes points at the list of them", () => {
  const changes = { ...NONE, entries: [entry("added")] };
  assert.equal(hasChanges(changes), true);
  assert.equal(
    importSummary({ ...IMPORT, changes }, "new.pdf"),
    "Here is what new.pdf changed in your Experiences. Read by rules only.",
  );
});

test("a first resume changes nothing the student already had", () => {
  assert.equal(
    changesExisting({ ...NONE, entries: [entry("added")], skills_added: ["Go"] }),
    false,
  );
  assert.equal(changesExisting({ ...NONE, entries: [entry("updated")] }), true);
  assert.equal(changesExisting({ ...NONE, entries: [entry("removed")] }), true);
  assert.equal(changesExisting({ ...NONE, skills_removed: ["Go"] }), true);
});
