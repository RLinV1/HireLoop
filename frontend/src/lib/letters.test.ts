import assert from "node:assert/strict";
import { test } from "node:test";

import {
  dispositionName,
  downloadOptions,
  filterLetters,
  hasPending,
  jobLabel,
  safeFileName,
  type Letter,
} from "./letters.ts";

function letter(over: Partial<Letter>): Letter {
  return {
    id: "1",
    name: "Letter",
    source: "own",
    status: "ready",
    error: null,
    text: "Hello",
    job_id: null,
    company: null,
    title: null,
    page_url: null,
    filename: null,
    has_file: false,
    is_default: false,
    edited: false,
    created_at: "2026-12-10T00:00:00Z",
    updated_at: "2026-12-10T00:00:00Z",
    job: null,
    ...over,
  };
}

test("the type filter groups the two writers as written by HireLoop", () => {
  const all = [
    letter({ id: "a", source: "upload" }),
    letter({ id: "b", source: "ollama" }),
    letter({ id: "c", source: "claude" }),
    letter({ id: "d", source: "own" }),
  ];
  const ids = (f: Parameters<typeof filterLetters>[1]) =>
    filterLetters(all, f)
      .map((l) => l.id)
      .join("");
  assert.equal(ids("all"), "abcd");
  assert.equal(ids("upload"), "a");
  assert.equal(ids("written"), "bc");
  assert.equal(ids("own"), "d");
});

test("hasPending is true only while a letter waits for Claude", () => {
  assert.equal(hasPending([letter({}), letter({ status: "failed" })]), false);
  assert.equal(hasPending([letter({}), letter({ status: "pending" })]), true);
});

test("downloads: original only with a file, none until the letter is ready", () => {
  const formats = (l: Letter) => downloadOptions(l).map((o) => o.format);
  assert.deepEqual(formats(letter({})), ["pdf", "docx", "txt"]);
  assert.deepEqual(formats(letter({ has_file: true })), ["pdf", "docx", "txt", "original"]);
  assert.deepEqual(formats(letter({ status: "pending" })), []);
  assert.deepEqual(formats(letter({ status: "failed" })), []);
});

test("dispositionName reads plain and UTF-8 names", () => {
  assert.equal(dispositionName(null), null);
  assert.equal(dispositionName('attachment; filename="Acme Letter.pdf"'), "Acme Letter.pdf");
  assert.equal(
    dispositionName("attachment; filename=\"x.pdf\"; filename*=UTF-8''Caf%C3%A9.pdf"),
    "Café.pdf",
  );
  assert.equal(dispositionName("inline"), null);
});

test("safeFileName strips path and reserved characters", () => {
  assert.equal(safeFileName("../a/b:c?.txt"), ".. a b c .txt");
  assert.equal(safeFileName("  "), "cover-letter");
});

test("jobLabel prefers the linked job, then the letter's own fields", () => {
  assert.equal(jobLabel(letter({})), null);
  assert.equal(jobLabel(letter({ company: "Acme" })), "Acme");
  assert.equal(jobLabel(letter({ company: "Acme", title: "Engineer" })), "Engineer at Acme");
  assert.equal(
    jobLabel(
      letter({
        company: "Old",
        job: { id: "j", company: "New", title: "Dev", url: null, logo_url: null },
      }),
    ),
    "Dev at New",
  );
});
