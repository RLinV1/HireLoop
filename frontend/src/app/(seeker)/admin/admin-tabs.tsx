"use client";

import { useSearchParams } from "next/navigation";
import { use } from "react";

import { TabRow } from "@/components/ui/tab-row";
import { adminHref, readAdminQuery, type AdminCounts } from "@/lib/admin-accounts";

export function AdminTabsWith({
  owner,
  counts,
}: {
  owner: boolean;
  counts: Promise<AdminCounts | null>;
}) {
  return <AdminTabs owner={owner} counts={use(counts)} />;
}

export function AdminTabs({
  owner,
  counts = null,
}: {
  owner: boolean;
  counts?: AdminCounts | null;
}) {
  const { tab } = readAdminQuery({ tab: useSearchParams().get("tab") ?? undefined });

  return (
    <TabRow
      label="Admin"
      value={tab}
      className="mb-4"
      options={[
        { value: "users", label: "Users", count: counts?.users, href: adminHref({}) },
        {
          value: "waitlist",
          label: "Waitlist",
          count: counts?.waiting,
          href: adminHref({ tab: "waitlist" }),
        },
        { value: "stats", label: "Stats", href: adminHref({ tab: "stats" }) },
        {
          value: "feedback",
          label: "Feedback",
          count: counts?.feedback,
          href: adminHref({ tab: "feedback" }),
        },
        {
          value: "duplicates",
          label: "Job Reports",
          count: counts?.duplicates,
          href: adminHref({ tab: "duplicates" }),
        },
        {
          value: "admins",
          label: "Admins",
          count: counts?.admins,
          href: adminHref({ tab: "admins" }),
        },
        ...(owner
          ? [
              { value: "activity", label: "Activity", href: adminHref({ tab: "activity" }) },
              { value: "health", label: "App Health", href: adminHref({ tab: "health" }) },
            ]
          : []),
      ]}
    />
  );
}
