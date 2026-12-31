import "server-only";

import {
  type AdminActions,
  type AdminCounts,
  type AdminQuery,
  type AdminStats,
  type AdminUsers,
  type FeedbackPage,
  type WaitlistPage,
} from "@/lib/admin-accounts";
import type { DuplicatesPage } from "@/lib/duplicates";
import { readAdmin, type Read } from "@/lib/fill-report-queries";

export function getAdminCounts(): Promise<Read<AdminCounts>> {
  return readAdmin("/admin/counts");
}

export function getAdminStats(): Promise<Read<AdminStats>> {
  return readAdmin("/admin/stats?days=30");
}

export function getFeedback({ show, page }: AdminQuery): Promise<Read<FeedbackPage>> {
  return readAdmin(`/admin/feedback?status=${show}&page=${page}`);
}

export function getDuplicates({ dupes, page }: AdminQuery): Promise<Read<DuplicatesPage>> {
  return readAdmin(`/admin/duplicates?show=${dupes}&page=${page}`);
}

export function getAdminUsers({ q, page, tab }: AdminQuery): Promise<Read<AdminUsers>> {
  const params = new URLSearchParams({ page: String(page) });
  if (q) params.set("q", q);
  if (tab === "admins") params.set("admins", "true");
  return readAdmin(`/admin/users?${params}`);
}

export function getAdminActions({ page }: AdminQuery): Promise<Read<AdminActions>> {
  return readAdmin(`/admin/actions?page=${page}`);
}

export function getWaitlist({ status, page }: AdminQuery): Promise<Read<WaitlistPage>> {
  return readAdmin(`/admin/waitlist?status=${status}&page=${page}`);
}
