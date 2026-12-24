import assert from "node:assert/strict";
import { test } from "node:test";

import { stillSaid } from "./claims.ts";

test("a claim goes away once its words are edited out", () => {
  const claims = [
    { kind: "number", text: "five thousand", sentence: "I had five thousand users." },
    { kind: "name", text: "SQL", sentence: "I wrote SQL." },
  ] as const;
  assert.deepEqual(stillSaid([...claims], "I had five thousand users."), [claims[0]]);
  assert.deepEqual(stillSaid([...claims], "I had 50 users."), []);
});

test("a claim is matched on whole words", () => {
  const forty = { kind: "number", text: "40", sentence: "I wrote 40 tests." } as const;
  for (const gone of [
    "It was 2040.",
    "I wrote 400 tests.",
    "I had 40,000 users.",
    "Version 3.40",
  ]) {
    assert.deepEqual(stillSaid([forty], gone), []);
  }
  for (const kept of ["I wrote 40 tests.", "There were 40.", "(40)"]) {
    assert.deepEqual(stillSaid([forty], kept), [forty]);
  }
  const cpp = { kind: "name", text: "C++", sentence: "I wrote C++." } as const;
  assert.deepEqual(stillSaid([cpp], "I wrote C++."), [cpp]);
});
