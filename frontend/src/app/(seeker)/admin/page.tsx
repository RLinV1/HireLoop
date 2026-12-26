import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { refuse } from "@/app/admin/refuse";
import { PageLinks } from "@/components/page-links";
import { PAGE_SEARCH, SearchField } from "@/components/ui/search-field";
import { TabLinks } from "@/components/ui/tabs";
import {
  getAdminActivity,
  getAdminCounts,
  getAdminUsers,
  getWaitlist,
} from "@/lib/admin-account-queries";
import { adminHref, readAdminQuery, type AdminQuery } from "@/lib/admin-accounts";
import type { AuthenticatedAccount } from "@/lib/auth";
import { cn } from "@/lib/cn";
import { getCurrentAccount } from "@/lib/session";

import { SEEKER_GUTTER } from "../gutter";
import { ActivityTiles } from "./activity-tiles";
import { HealthLinks } from "./health-links";
import { UsersTable } from "./users-table";
import { Waitlist } from "./waitlist";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const query = readAdminQuery(await searchParams);
  const [account, { data: counts, status }, activity] = await Promise.all([
    getCurrentAccount(),
    getAdminCounts(),
    getAdminActivity().then(
      (read) => read.data,
      () => null,
    ),
  ]);
  if (!counts) refuse(status);
  if (!account) refuse(401);
  if (query.tab === "health" && !account.is_owner) redirect(adminHref({}));

  return (
    <div className={cn("max-w-app mx-auto w-full flex-1 py-5", SEEKER_GUTTER)}>
      <ActivityTiles activity={activity} />
      <TabLinks
        ruled
        label="Admin"
        value={query.tab}
        className="mb-4 gap-5 overflow-x-auto sm:gap-7"
        options={[
          { value: "users", label: "Users", count: counts.users, href: adminHref({}) },
          {
            value: "waitlist",
            label: "Waitlist",
            count: counts.waiting,
            href: adminHref({ tab: "waitlist" }),
          },
          {
            value: "admins",
            label: "Admins",
            count: counts.admins,
            href: adminHref({ tab: "admins" }),
          },
          ...(account.is_owner
            ? [{ value: "health", label: "App Health", href: adminHref({ tab: "health" }) }]
            : []),
        ]}
      />
      {query.tab === "waitlist" ? (
        <WaitlistTab query={query} />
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
