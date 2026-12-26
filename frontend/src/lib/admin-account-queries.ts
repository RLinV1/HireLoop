import "server-only";

import {
  type AdminActivity,
  type AdminCounts,
  type AdminQuery,
  type AdminUsers,
  type WaitlistPage,
} from "@/lib/admin-accounts";
import { readAdmin, type Read } from "@/lib/fill-report-queries";

export function getAdminCounts(): Promise<Read<AdminCounts>> {
  return readAdmin("/admin/counts");
}

export function getAdminActivity(): Promise<Read<AdminActivity>> {
  return readAdmin("/admin/activity");
}

export function getAdminUsers({ q, page, tab }: AdminQuery): Promise<Read<AdminUsers>> {
  const params = new URLSearchParams({ page: String(page) });
  if (q) params.set("q", q);
  if (tab === "admins") params.set("admins", "true");
  return readAdmin(`/admin/users?${params}`);
}

export function getWaitlist({ status, page }: AdminQuery): Promise<Read<WaitlistPage>> {
  return readAdmin(`/admin/waitlist?status=${status}&page=${page}`);
}
