"use server";

import { feedbackSent } from "@/lib/admin-accounts";
import { feedbackCall } from "@/lib/applicant-call";

export async function sendFeedback(
  kind: string,
  message: string,
): Promise<{ error: string | null }> {
  const refused = feedbackSent(String(kind), String(message));
  if (refused) return { error: refused };
  const { error } = await feedbackCall({
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind, message }),
  });
  return { error };
}
