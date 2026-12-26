"use server";

import { revalidatePath } from "next/cache";

import type { WaitlistEntry } from "@/lib/admin-accounts";
import { API_UNREACHABLE } from "@/lib/api-answer";
import { apiFetch, extractErrorMessage } from "@/lib/auth";
import { isReportId as isId } from "@/lib/fill-reports";
import { getAccessToken } from "@/lib/session";

export type AdminAnswer<T = null> = { error: string } | { error: null; data: T };

async function send<T>(id: string, path: string, init: RequestInit): Promise<AdminAnswer<T>> {
  if (!isId(id)) return { error: "That account is gone." };
  const token = await getAccessToken();
  if (!token) return { error: "You're signed out. Sign in again to continue." };
  try {
    const response = await apiFetch(path, init, token);
    if (!response.ok) return { error: await extractErrorMessage(response) };
    const data = (response.status === 204 ? null : await response.json()) as T;
    revalidatePath("/admin");
    return { error: null, data };
  } catch {
    return { error: API_UNREACHABLE };
  }
}

export async function setAdmin(id: string, isAdmin: boolean): Promise<AdminAnswer> {
  return send(id, `/admin/users/${id}/admin`, {
    method: "PUT",
    body: JSON.stringify({ is_admin: isAdmin === true }),
  });
}

export async function deleteUser(id: string): Promise<AdminAnswer> {
  return send(id, `/admin/users/${id}`, { method: "DELETE" });
}

export async function approveRequest(id: string): Promise<AdminAnswer<WaitlistEntry>> {
  return send(id, `/admin/waitlist/${id}/approve`, { method: "POST" });
}

export async function declineRequest(id: string): Promise<AdminAnswer<WaitlistEntry>> {
  return send(id, `/admin/waitlist/${id}/decline`, { method: "POST" });
}

export async function markFeedback(id: string, done: boolean): Promise<AdminAnswer> {
  return send(id, `/admin/feedback/${id}`, {
    method: "PUT",
    body: JSON.stringify({ done: done === true }),
  });
}
