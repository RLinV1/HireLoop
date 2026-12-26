"use server";

import { API_UNREACHABLE } from "@/lib/api-answer";
import { apiFetch, extractErrorMessage } from "@/lib/auth";

export type ConfirmState = { done: boolean; error: string | null };

const BAD_LINK = "This link is not complete. Open it from the email again.";

export async function confirmWaitlist(_: ConfirmState, form: FormData): Promise<ConfirmState> {
  const token = String(form.get("token") ?? "");
  if (!/^[\w-]{20,100}$/.test(token)) return { done: false, error: BAD_LINK };
  try {
    const response = await apiFetch("/waitlist/confirm", {
      method: "POST",
      body: JSON.stringify({ token }),
    });
    if (response.ok) return { done: true, error: null };
    return { done: false, error: await extractErrorMessage(response) };
  } catch {
    return { done: false, error: API_UNREACHABLE };
  }
}
