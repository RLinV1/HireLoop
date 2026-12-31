import assert from "node:assert/strict";
import { test } from "node:test";

import {
  adminHref,
  dayName,
  feedbackSent,
  overDays,
  readAdminQuery,
  rightsOver,
  signInNames,
} from "./admin-accounts.ts";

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
    show: "new",
    dupes: "open",
  });
});

test("an address reads back as it was written", () => {
  const query = {
    tab: "waitlist",
    q: "",
    page: 1,
    status: "declined",
    show: "new",
    dupes: "deleted",
  } as const;
  const params = Object.fromEntries(new URL(adminHref(query), "http://x").searchParams);
  assert.deepEqual(readAdminQuery(params), query);
  assert.equal(adminHref({ tab: "users", q: "", page: 1 }), "/admin");
});

test("the feedback tab's address keeps what it shows", () => {
  assert.equal(adminHref({ tab: "feedback", show: "done" }), "/admin?tab=feedback&show=done");
  assert.equal(readAdminQuery({ tab: "feedback", show: "done" }).show, "done");
  assert.equal(readAdminQuery({ tab: "stats" }).tab, "stats");
  assert.equal(adminHref({ tab: "activity", page: 2 }), "/admin?tab=activity&page=2");
  assert.equal(readAdminQuery({ tab: "activity" }).tab, "activity");
});

test("a chart's number is a total, or an average for people counted each day", () => {
  assert.equal(overDays([1, 2, 4], "total"), 7);
  assert.equal(overDays([1, 2, 4], "average"), 2.3);
  assert.equal(overDays([], "average"), 0);
});

test("a UTC day reads the same in every time zone", () => {
  assert.equal(dayName("2026-12-01"), "Dec 1");
});

test("feedback needs words and a known kind", () => {
  assert.equal(feedbackSent("idea", "  "), "Write your feedback first.");
  assert.equal(feedbackSent("praise", "x"), "Pick what your feedback is about.");
  assert.equal(feedbackSent("idea", "x".repeat(2001)), "Keep it under 2,000 characters.");
  assert.equal(feedbackSent("idea", "Sort by pay"), null);
});

test("sign-in ways read as names", () => {
  assert.equal(signInNames(["email", "google"]), "email and Google");
  assert.equal(signInNames([]), "unknown");
});
