"use server";

import { headers } from "next/headers";

import { apiFetch } from "@/lib/auth";

import { answerBody } from "./answer";

export type SurveyState = { sent: boolean; error: string | null };

/**
 * Sends the survey's answer (KAN-471) to `POST /uninstall-answers`, with no
 * session: the answer is anonymous. The student's address goes along as
 * `x-workit-client-ip` only for the API's per-sender cap, which keeps it in
 * memory and never stores it (backend/app/routers/uninstall_answers.py).
 * The address is the first entry of `x-forwarded-for`: the Caddy edge
 * replaces whatever the browser sent with the browser's own address, and a
 * hop after it can only append.
 * `cf-connecting-ip` is never read: a browser can set it itself. With no
 * edge in front, none is sent unless the browser sends one, and the API
 * believes it only from the web app (backend/app/client_address.py).
 */
export async function sendAnswer(_: SurveyState, form: FormData): Promise<SurveyState> {
  const body = answerBody(form);
  if (!body) return { sent: false, error: "Pick one answer first." };
  const headersList = await headers();
  const address = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
  try {
    const response = await apiFetch("/uninstall-answers", {
      method: "POST",
      body: JSON.stringify(body),
      headers: address ? { "x-workit-client-ip": address } : {},
    });
    // 429: this sender, or everyone today, has sent enough; an earlier answer is in.
    if (response.ok || response.status === 429) return { sent: true, error: null };
    return { sent: false, error: "That didn't send. Try again." };
  } catch {
    return {
      sent: false,
      error: "Could not reach the server. Check your connection and try again.",
    };
  }
}
