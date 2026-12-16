import assert from "node:assert/strict";
import { test } from "node:test";

import { externalHref, pathSegment } from "./path-segment.ts";

test("an id goes into a path as one segment that can't climb out of it", () => {
  assert.equal(
    pathSegment("3f1c2b9e-0000-4000-8000-000000000001"),
    "3f1c2b9e-0000-4000-8000-000000000001",
  );
  assert.equal(pathSegment("a/b"), "a%2Fb");
  for (const climbing of ["..", ".", ""]) {
    assert.equal(pathSegment(climbing), "-", climbing);
  }
  // A typed "%2e%2e" is sent as its own characters, not as dots.
  assert.equal(pathSegment("%2e%2e"), "%252e%252e");
  // A URL resolves what is left as a plain segment.
  assert.equal(
    new URL(`/applicants/me/resumes/${pathSegment("..")}`, "http://api.test").pathname,
    "/applicants/me/resumes/-",
  );
});

test("a link out is http or https only, with no user name in it", () => {
  assert.equal(
    externalHref("https://boards.greenhouse.io/acme/jobs/1"),
    "https://boards.greenhouse.io/acme/jobs/1",
  );
  assert.equal(
    externalHref("http://localhost:3000/practice/1"),
    "http://localhost:3000/practice/1",
  );
  for (const bad of [
    "javascript:alert(1)",
    "data:text/html,hi",
    "https://me@evil.test/",
    "not a url",
    "",
    null,
    undefined,
  ]) {
    assert.equal(externalHref(bad), null, String(bad));
  }
});
