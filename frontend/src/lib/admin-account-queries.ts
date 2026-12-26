import "server-only";

import {
  type AdminCounts,
  type AdminQuery,
  type AdminUsers,
  type WaitlistPage,
  type WaitlistStatus,
} from "@/lib/admin-accounts";
import { readAdmin, type Read } from "@/lib/fill-report-queries";

export function getAdminCounts(): Promise<Read<AdminCounts>> {
  return readAdmin("/admin/counts");
}

export function getAdminUsers({ q, page, tab }: AdminQuery): Promise<Read<AdminUsers>> {
  const params = new URLSearchParams({ page: String(page) });
  if (q) params.set("q", q);
  if (tab === "admins") params.set("admins", "true");
  return readAdmin(`/admin/users?${params}`);
}

export function getWaitlist(status: WaitlistStatus): Promise<Read<WaitlistPage>> {
  return readAdmin(`/admin/waitlist?status=${status}`);
}
