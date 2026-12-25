import "server-only";

import { passwordTokens, readAnswer, type PasswordTokens } from "@/lib/api-answer";
import { apiFetch } from "@/lib/auth";
import { browserAddressHeader } from "@/lib/browser-address";
import type { createSupabaseServerClient } from "@/lib/supabase/server";

export async function startPasswordSession(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  email: string,
  password: string,
  invalid: string,
): Promise<{ accessToken: string } | { error: string; wrong: boolean }> {
  const from = await browserAddressHeader();
  const answer = await readAnswer<PasswordTokens>(() =>
    apiFetch("/autofill/session", {
      method: "POST",
      body: JSON.stringify({ email, password }),
      headers: from,
    }),
  );
  if (answer.kind === "unreachable") console.error("[password] API unreachable", answer.detail);
  const result = passwordTokens(answer, invalid);
  if ("error" in result) return result;

  const { data, error } = await supabase.auth.setSession(result.tokens);
  if (error || !data.session) {
    return { error: error?.message ?? "Sign-in failed. Please try again.", wrong: false };
  }
  return { accessToken: data.session.access_token };
}
