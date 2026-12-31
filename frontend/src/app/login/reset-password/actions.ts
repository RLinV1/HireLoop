"use server";

import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requestOrigin } from "@/lib/request-origin";
import { verifyTurnstile } from "@/lib/verify-turnstile";

export type ResetState = { sent: boolean; error: string | null; email: string };

export async function requestReset(_prev: ResetState, formData: FormData): Promise<ResetState> {
  const email = formData.get("email");
  if (typeof email !== "string" || !email.trim()) {
    return { sent: false, error: "Please enter your email address.", email: "" };
  }

  const captchaError = await verifyTurnstile(formData, "reset");
  if (captchaError) return { sent: false, error: captchaError, email };

  const supabase = await createSupabaseServerClient();
  const origin = await requestOrigin();

  // Always show the success message — never reveal whether an account exists.
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: `${origin}/auth/confirm`,
  });

  if (error) {
    console.error("[reset-password] resetPasswordForEmail failed:", error.message);
    // A limit or a broken mail server says nothing about the account, so the
    // student may hear it: otherwise they wait for an email that never comes.
    const status = (error as { status?: number }).status ?? 0;
    if (status === 429 || status >= 500) {
      return {
        sent: false,
        error: "We couldn't send the email right now. Try again in a few minutes.",
        email,
      };
    }
  }

  return { sent: true, error: null, email };
}
