import { cookies } from "next/headers";
import { notFound } from "next/navigation";

import { getCurrentAccount } from "@/lib/session";

import { AdminShell } from "./admin-shell";

/**
 * The admin shell (KAN-879, KAN-1010): the sidebar beside the page
 * (`admin-shell.tsx`). It turns away an account that is not the main
 * admin's before `loading.tsx` sends this shell, so a student gets the root
 * 404 and never sees it; each page's API read still decides who may read the
 * numbers. It reads one cookie, shadcn's
 * `sidebar_state`, so a collapsed sidebar stays collapsed on the next page
 * and visit, drawn so on the server with nothing jumping as it loads.
 */
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const account = await getCurrentAccount();
  if (account && !account.is_owner) notFound();
  const open = (await cookies()).get("sidebar_state")?.value !== "false";
  return <AdminShell defaultOpen={open}>{children}</AdminShell>;
}
