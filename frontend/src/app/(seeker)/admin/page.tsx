import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { refuse } from "@/app/admin/refuse";
import { PageLinks } from "@/components/page-links";
import { PAGE_SEARCH, SearchField } from "@/components/ui/search-field";
import { TabRow } from "@/components/ui/tab-row";
import {
  getAdminActions,
  getAdminCounts,
  getAdminStats,
  getAdminUsers,
  getDuplicates,
  getFeedback,
  getWaitlist,
} from "@/lib/admin-account-queries";
import { adminHref, readAdminQuery, type AdminQuery } from "@/lib/admin-accounts";
import type { AuthenticatedAccount } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { getCurrentAccount } from "@/lib/session";

import { SEEKER_GUTTER } from "../gutter";
import { Activity } from "./activity";
import { Duplicates } from "./duplicates";
import { FeedbackList } from "./feedback";
import { HealthLinks } from "./health-links";
import { Stats } from "./stats";
import { UsersTable } from "./users-table";
import { Waitlist } from "./waitlist";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const query = readAdminQuery(await searchParams);
  const [account, { data: counts, status }] = await Promise.all([
    getCurrentAccount(),
    getAdminCounts(),
  ]);
  if (!counts) refuse(status);
  if (!account) refuse(401);
  if ((query.tab === "health" || query.tab === "activity") && !account.is_owner)
    redirect(adminHref({}));

  return (
    <div className={cn("max-w-app mx-auto w-full flex-1 py-5", SEEKER_GUTTER)}>
      <TabRow
        label="Admin"
        value={query.tab}
        className="mb-4"
        options={[
          { value: "users", label: "Users", count: counts.users, href: adminHref({}) },
          {
            value: "waitlist",
            label: "Waitlist",
            count: counts.waiting,
            href: adminHref({ tab: "waitlist" }),
          },
          { value: "stats", label: "Stats", href: adminHref({ tab: "stats" }) },
          {
            value: "feedback",
            label: "Feedback",
            count: counts.feedback,
            href: adminHref({ tab: "feedback" }),
          },
          {
            value: "duplicates",
            label: "Job Reports",
            count: counts.duplicates,
            href: adminHref({ tab: "duplicates" }),
          },
          {
            value: "admins",
            label: "Admins",
            count: counts.admins,
            href: adminHref({ tab: "admins" }),
          },
          ...(account.is_owner
            ? [
                { value: "activity", label: "Activity", href: adminHref({ tab: "activity" }) },
                { value: "health", label: "App Health", href: adminHref({ tab: "health" }) },
              ]
            : []),
        ]}
      />
      {query.tab === "waitlist" ? (
        <WaitlistTab query={query} />
      ) : query.tab === "stats" ? (
        <StatsTab />
      ) : query.tab === "feedback" ? (
        <FeedbackTab query={query} />
      ) : query.tab === "duplicates" ? (
        <DuplicatesTab query={query} />
      ) : query.tab === "activity" ? (
        <ActivityTab query={query} />
      ) : query.tab === "health" ? (
        <HealthLinks />
      ) : (
        <UsersTab query={query} me={account} />
      )}
    </div>
  );
}

async function UsersTab({ query, me }: { query: AdminQuery; me: AuthenticatedAccount }) {
  const { data, status } = await getAdminUsers(query);
  if (!data) refuse(status);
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
