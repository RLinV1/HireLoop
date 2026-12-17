import assert from "node:assert/strict";
import { test } from "node:test";

import { noDescription } from "./no-description.ts";

test("a posting that closed says it closed", () => {
  assert.deepEqual(noDescription({ open: false, postingHref: null }), { closed: true });
});

test("a job never known closed has no closed claim and links to its posting", () => {
  assert.deepEqual(noDescription({ open: true, postingHref: "https://x.example/job/1" }), {
    closed: false,
    href: "https://x.example/job/1",
  });
});

test("an unknown open state is not a closed one", () => {
  assert.deepEqual(noDescription({ open: undefined, postingHref: null }), {
    closed: false,
    href: null,
  });
});
