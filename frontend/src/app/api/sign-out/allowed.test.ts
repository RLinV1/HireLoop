import assert from "node:assert/strict";
import { test } from "node:test";

import { signOutAllowed } from "./allowed.ts";

const headers = (site?: string) =>
  new Headers(site === undefined ? {} : { "sec-fetch-site": site });

test("the desktop app's own request and the website's own page may sign out", () => {
  assert.equal(signOutAllowed(headers()), true);
  assert.equal(signOutAllowed(headers("none")), true);
  assert.equal(signOutAllowed(headers("same-origin")), true);
});

test("another site's page may not", () => {
  assert.equal(signOutAllowed(headers("cross-site")), false);
  assert.equal(signOutAllowed(headers("same-site")), false);
  assert.equal(signOutAllowed(headers("something-else")), false);
});
