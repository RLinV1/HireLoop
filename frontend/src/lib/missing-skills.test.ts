import assert from "node:assert/strict";
import { test } from "node:test";

import { askedIn, readNote } from "./missing-skills.ts";

test("a skill's count is over the saved jobs that were read", () => {
  assert.equal(askedIn(9, 14), "Asked for in 9 of 14 saved jobs");
});

test("the note says how many saved jobs have no skills list", () => {
  assert.equal(readNote(14, 14), null);
  assert.equal(
    readNote(14, 11),
    "3 of your 14 saved jobs have no skills list yet, so they are not counted.",
  );
  assert.equal(
    readNote(14, 13),
    "1 of your 14 saved jobs has no skills list yet, so it is not counted.",
  );
  assert.equal(
    readNote(1, 0),
    "Your saved job has no skills list yet, so there is nothing to count.",
  );
  assert.equal(
    readNote(4, 0),
    "None of your 4 saved jobs has a skills list yet, so there is nothing to count.",
  );
});
