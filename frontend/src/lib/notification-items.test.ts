import assert from "node:assert/strict";
import { test } from "node:test";

import { notificationItems } from "../shared-ui/notification-items.ts";

const row = (id: string, ...jobs: { job_id: string; company_key: string }[]) => ({
  id,
  type: "company_follow",
  title: "New Job",
  body: "Engineer.",
  data: jobs.map((job) => ({ ...job, title: "Engineer", company: "Acme" })),
  read_at: null,
  created_at: "2026-12-25T00:00:00Z",
});

test("a followed company's notice opens its job, or its page, and groups by company", () => {
  const acme = { job_id: "j1", company_key: "acme" };
  const { items } = notificationItems({
    notifications: [row("a", acme), row("b", acme, { ...acme, job_id: "j2" })],
    unread_count: 2,
  });
  assert.deepEqual(
    items.map((item) => [item.href, item.kind]),
    [
      ["/jobs/j1", "company_follow:acme"],
      ["/companies/acme", "company_follow:acme"],
    ],
  );
});

test("a job Auto Apply couldn't finish opens the queue", () => {
  const { items } = notificationItems({
    notifications: [{ ...row("a", { job_id: "j1", company_key: "" }), type: "auto_apply" }],
    unread_count: 1,
  });
  assert.equal(items[0].href, "/auto-apply");
});
