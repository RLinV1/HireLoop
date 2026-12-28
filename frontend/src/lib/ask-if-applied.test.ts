import assert from "node:assert/strict";
import { test } from "node:test";

import { askIfApplied } from "./ask-if-applied.ts";

test("only a connected extension answers for the applicant", () => {
  assert.equal(askIfApplied({ installed: false }), true);
  assert.equal(askIfApplied({ installed: true, signedIn: false, pinned: null }), true);
  assert.equal(askIfApplied({ installed: true, signedIn: true, pinned: false }), false);
});
