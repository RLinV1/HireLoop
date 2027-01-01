import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { refuse } from "@/app/admin/refuse";
import { PageLinks } from "@/components/page-links";
import { PAGE_SEARCH, SearchField } from "@/components/ui/search-field";
import {
  getAdminActions,
  getAdminStats,
  getAdminUsers,
  getDuplicates,
  getFeedback,
  getWaitlist,
} from "@/lib/admin-account-queries";
import { adminHref, readAdminQuery, type AdminQuery } from "@/lib/admin-accounts";
import { cn } from "@/lib/cn";
import { getCurrentAccount } from "@/lib/session";

import { Activity } from "./activity";
import { Duplicates } from "./duplicates";
import { FeedbackList } from "./feedback";
import { HealthLinks } from "./health-links";
import { AdminSkeleton } from "./skeleton";
import { Stats } from "./stats";
import { UsersTable } from "./users-table";
import { Waitlist } from "./waitlist";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const query = readAdminQuery(await searchParams);
  return (
    <Suspense key={adminHref(query)} fallback={<AdminSkeleton />}>
      <OpenTab query={query} />
    </Suspense>
  );
}

async function OpenTab({ query }: { query: AdminQuery }) {
  if (query.tab === "health" || query.tab === "activity") {
    const account = await getCurrentAccount();
    if (!account) refuse(503);
    if (!account.is_owner) redirect(adminHref({}));
    return query.tab === "health" ? <HealthLinks /> : <ActivityTab query={query} />;
  }
  if (query.tab === "waitlist") return <WaitlistTab query={query} />;
  if (query.tab === "stats") return <StatsTab />;
  if (query.tab === "feedback") return <FeedbackTab query={query} />;
  if (query.tab === "duplicates") return <DuplicatesTab query={query} />;
  return <UsersTab query={query} />;
}

async function UsersTab({ query }: { query: AdminQuery }) {
  const [me, { data, status }] = await Promise.all([getCurrentAccount(), getAdminUsers(query)]);
  if (!data) refuse(status);
  if (!me) refuse(503);
  const pages = Math.max(1, Math.ceil(data.total / data.page_size));
  if (query.page > pages) redirect(adminHref({ ...query, page: pages }));

  return (
    <>
      <form action="/admin" role="search" className={cn(PAGE_SEARCH, "mb-3")}>
        {query.tab === "admins" && <input type="hidden" name="tab" value="admins" />}
        <SearchField
          key={`${query.tab} ${query.q}`}
          id="user-search"
          label="Search Users"
          name="q"
          maxLength={100}
          placeholder="Search name or email"
          defaultValue={query.q}
        />
      </form>
      <UsersTable users={data.users} me={{ id: me.id, is_owner: me.is_owner === true }} />
      {pages > 1 && (
        <PageLinks page={query.page} pages={pages} href={(page) => adminHref({ ...query, page })} />
      )}
    </>
  );
}

async function WaitlistTab({ query }: { query: AdminQuery }) {
  const { data, status } = await getWaitlist(query);
  if (!data) refuse(status);
  const pages = Math.max(1, Math.ceil(data.counts[query.status] / data.page_size));
  if (query.page > pages) redirect(adminHref({ ...query, page: pages }));

  return (
    <>
      <Waitlist
        key={query.status}
        entries={data.entries}
        counts={data.counts}
        status={query.status}
      />
      {pages > 1 && (
        <PageLinks page={query.page} pages={pages} href={(page) => adminHref({ ...query, page })} />
      )}
    </>
  );
}

async function ActivityTab({ query }: { query: AdminQuery }) {
  const { data, status } = await getAdminActions(query);
  if (!data) refuse(status);
  const pages = Math.max(1, Math.ceil(data.total / data.page_size));
  if (query.page > pages) redirect(adminHref({ ...query, page: pages }));

  return (
    <>
      <Activity actions={data.actions} />
      {pages > 1 && (
        <PageLinks page={query.page} pages={pages} href={(page) => adminHref({ ...query, page })} />
      )}
    </>
  );
}

async function StatsTab() {
  const { data, status } = await getAdminStats();
  if (!data) refuse(status);
  return <Stats stats={data} />;
}

async function DuplicatesTab({ query }: { query: AdminQuery }) {
  const { data, status } = await getDuplicates(query);
  if (!data) refuse(status);
  const pages = Math.max(1, Math.ceil(data.counts[query.dupes] / data.page_size));
  if (query.page > pages) redirect(adminHref({ ...query, page: pages }));

  return (
    <>
      <Duplicates
        key={query.dupes}
        reports={data.reports}
        merges={data.merges}
        counts={data.counts}
        shown={query.dupes}
      />
      {pages > 1 && (
        <PageLinks page={query.page} pages={pages} href={(page) => adminHref({ ...query, page })} />
      )}
    </>
  );
}

async function FeedbackTab({ query }: { query: AdminQuery }) {
  const { data, status } = await getFeedback(query);
  if (!data) refuse(status);
  const pages = Math.max(1, Math.ceil(data.counts[query.show] / data.page_size));
  if (query.page > pages) redirect(adminHref({ ...query, page: pages }));

  return (
    <>
      <FeedbackList
        key={query.show}
        entries={data.entries}
        counts={data.counts}
        show={query.show}
      />
      {pages > 1 && (
        <PageLinks page={query.page} pages={pages} href={(page) => adminHref({ ...query, page })} />
      )}
    </>
  );
}
