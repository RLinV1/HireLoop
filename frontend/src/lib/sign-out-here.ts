import "server-only";

import type { createSupabaseServerClient } from "@/lib/supabase/server";

/**
 * Signs out the session this browser just got, after a sign-in step behind
 * it failed: left in place, it let the student into the seeker pages with
 * no account, or with an account the form did not ask for (2026-12-04,
 * ./account-setup.ts). Local scope, so only this browser's session goes.
 * Never throws: a failed sign-out is logged under `tag`, and the seeker
 * pages still send such a session to finish setup (FINISH_SETUP_PATH).
 * Shared by the OAuth finish (./oauth-finish.ts) and the password sign-in
 * (app/login/actions.ts).
 */
export async function signOutHere(
  supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>,
  tag: string,
): Promise<void> {
  try {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) console.error(`[${tag}] sign_out_failed`, error.code ?? error.message);
  } catch (error) {
    console.error(`[${tag}] sign_out_failed`, error);
  }
}
