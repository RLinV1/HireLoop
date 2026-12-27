import assert from "node:assert/strict";
import { test } from "node:test";

import { hasPassword, PASSWORD_SET } from "./has-password.ts";

const google = { provider: "google" };

test("an account has a password when it signed up with one or set one later", () => {
  assert.equal(hasPassword({ identities: [{ provider: "email" }] }), true);
  assert.equal(hasPassword({ identities: [google], user_metadata: PASSWORD_SET }), true);
  assert.equal(hasPassword({ identities: [google], user_metadata: { name: "Sam" } }), false);
  assert.equal(hasPassword({}), false);
});
