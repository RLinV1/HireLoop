import assert from "node:assert/strict";
import { test } from "node:test";

import { continueLinkOf } from "./continue-link.ts";

test("an open posting's http or https apply link is the Continue Application link", () => {
  assert.equal(
    continueLinkOf("https://boards.greenhouse.io/acme/jobs/1", true),
    "https://boards.greenhouse.io/acme/jobs/1",
  );
  assert.equal(continueLinkOf("http://acme.test/apply", true), "http://acme.test/apply");
});

test("a closed posting, another scheme or no address gives no link", () => {
  assert.equal(continueLinkOf("https://acme.test/apply", false), null);
  assert.equal(continueLinkOf("javascript:alert(1)", true), null);
  assert.equal(continueLinkOf("mailto:jobs@acme.test", true), null);
  assert.equal(continueLinkOf("not a url", true), null);
  assert.equal(continueLinkOf("", true), null);
  assert.equal(continueLinkOf(null, true), null);
});
