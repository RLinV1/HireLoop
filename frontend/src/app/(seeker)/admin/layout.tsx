import { notFound } from "next/navigation";
import { Suspense } from "react";

import { getAdminCounts } from "@/lib/admin-account-queries";
import { cn } from "@/lib/cn";
import { getCurrentAccount } from "@/lib/session";

import { SEEKER_GUTTER } from "../gutter";
import { AdminTabs, AdminTabsWith } from "./admin-tabs";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const account = await getCurrentAccount();
  if (account && !account.is_admin) notFound();
  const owner = account?.is_owner === true;
  const counts = getAdminCounts().then(
    ({ data }) => data,
    () => null,
  );

  return (
    <div className={cn("max-w-app mx-auto w-full flex-1 py-5", SEEKER_GUTTER)}>
      <Suspense fallback={<AdminTabs owner={owner} />}>
        <AdminTabsWith owner={owner} counts={counts} />
      </Suspense>
      {children}
    </div>
  );
}
