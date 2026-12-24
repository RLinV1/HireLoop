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
