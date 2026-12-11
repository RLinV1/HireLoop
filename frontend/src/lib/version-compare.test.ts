import assert from "node:assert/strict";
import { test } from "node:test";

import { isNewer, parseVersion } from "./version-compare.ts";

test("parseVersion reads a tag or a bare version", () => {
  assert.deepEqual(parseVersion("v0.2.0"), [0, 2, 0]);
  assert.deepEqual(parseVersion("1.10.3"), [1, 10, 3]);
  assert.equal(parseVersion("v1.2"), null);
  assert.equal(parseVersion("v1.2.3-beta.1"), null);
  assert.equal(parseVersion(""), null);
});

test("isNewer compares number by number, not as text", () => {
  assert.equal(isNewer("v0.10.0", "0.9.0"), true);
  assert.equal(isNewer("v0.2.1", "0.2.0"), true);
  assert.equal(isNewer("v1.0.0", "0.99.99"), true);
  assert.equal(isNewer("v0.2.0", "0.2.0"), false);
  assert.equal(isNewer("v0.1.9", "0.2.0"), false);
});

test("isNewer is false when a version is unreadable", () => {
  assert.equal(isNewer("nightly", "0.2.0"), false);
  assert.equal(isNewer("v0.3.0", "dev"), false);
});
