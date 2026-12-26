"use server";

import { API_UNREACHABLE } from "@/lib/api-answer";
import { apiFetch, extractErrorMessage } from "@/lib/auth";
import { browserAddressHeader } from "@/lib/browser-address";

import { waitlistRequest } from "./waitlist-request";

export type WaitlistState = {
  sent: false | "confirm" | "kept" | "listed";
  error: string | null;
  email: string;
  reason: string;
};

const SENT = ["confirm", "kept", "listed"] as const;

export async function joinWaitlist(_: WaitlistState, form: FormData): Promise<WaitlistState> {
  const typed = {
    email: String(form.get("email") ?? "").slice(0, 100),
    reason: String(form.get("reason") ?? "").slice(0, 1000),
  };
  const body = waitlistRequest(form);
  if (!body) return { ...typed, sent: false, error: "Fill out both boxes." };
  try {
    const response = await apiFetch("/waitlist", {
      method: "POST",
      body: JSON.stringify(body),
      headers: await browserAddressHeader(),
    });
    if (response.ok) {
      const answer = (await response.json()) as { next?: string };
      const sent = SENT.find((next) => next === answer.next) ?? "confirm";
      return { ...typed, sent, error: null };
    }
    return { ...typed, sent: false, error: await extractErrorMessage(response) };
  } catch {
    return { ...typed, sent: false, error: API_UNREACHABLE };
  }
}
