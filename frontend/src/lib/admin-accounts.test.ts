import assert from "node:assert/strict";
import { test } from "node:test";

import { adminHref, readAdminQuery, rightsOver, signInNames } from "./admin-accounts.ts";

const owner = { id: "o", is_owner: true };
const promoted = { id: "m", is_owner: false };

test("only the main admin may make, revoke or delete an admin", () => {
  assert.deepEqual(rightsOver({ id: "s", role: "user" }, owner), {
    admin: true,
    remove: true,
    note: null,
  });
  assert.deepEqual(rightsOver({ id: "s", role: "user" }, promoted), {
    admin: false,
    remove: true,
    note: null,
  });
  assert.equal(rightsOver({ id: "i", role: "admin" }, owner).admin, true);
  assert.equal(rightsOver({ id: "i", role: "admin" }, promoted).remove, false);
});

test("no one may change the main admin, and no admin deletes their own account here", () => {
  for (const me of [owner, promoted]) {
    const rights = rightsOver({ id: "o", role: "owner" }, me);
    assert.deepEqual([rights.admin, rights.remove], [false, false]);
  }
  assert.equal(rightsOver({ id: "m", role: "admin" }, promoted).remove, false);
});

test("a bad address falls back to the first tab and page", () => {
  assert.deepEqual(readAdminQuery({ tab: "x", page: "-2", status: "no", q: ["a", "b"] }), {
    tab: "users",
    q: "",
    page: 1,
    status: "waiting",
  });
});

test("an address reads back as it was written", () => {
  const query = { tab: "waitlist", q: "", page: 1, status: "declined" } as const;
  const params = Object.fromEntries(new URL(adminHref(query), "http://x").searchParams);
  assert.deepEqual(readAdminQuery(params), query);
  assert.equal(adminHref({ tab: "users", q: "", page: 1 }), "/admin");
});

test("sign-in ways read as names", () => {
  assert.equal(signInNames(["email", "google"]), "email and Google");
  assert.equal(signInNames([]), "unknown");
});
