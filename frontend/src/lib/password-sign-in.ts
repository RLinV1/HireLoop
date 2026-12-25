import "server-only";

import { readAnswer, signInAccount } from "@/lib/api-answer";
import { apiFetch, type AuthenticatedAccount } from "@/lib/auth";
import { startPasswordSession } from "@/lib/password-session";
import { signOutHere } from "@/lib/sign-out-here";
import { createSupabaseServerClient } from "@/lib/supabase/server";

// Same message for a wrong password, an unknown email and the wrong account
// type — telling them apart lets anyone enumerate registered addresses.
const INVALID_CREDENTIALS = "Invalid email or password.";

export async function passwordSignIn(
  email: string,
  password: string,
  accountType: FormDataEntryValue | null,
): Promise<{ account: AuthenticatedAccount } | { error: string }> {
  const supabase = await createSupabaseServerClient();

  // attempt to login and get the cookie
  const signIn = await startPasswordSession(
    supabase,
    email.trim().toLowerCase(), // all email is saved with lowercase in db
    password,
    INVALID_CREDENTIALS,
  );
  if ("error" in signIn) return { error: signIn.error };

  // get user information. Supabase has set the session cookie by now, so
  // every way this can fail signs it out again: the wrong account type, a
  // refusal, and an API that gave no answer (down, past the 10 s read
  // limit, or a body that isn't JSON), which used to throw out of the
  // action and leave the student half signed in (lib/api-answer.ts).
  const answer = await readAnswer<AuthenticatedAccount>(() =>
    apiFetch("/auth/me", { method: "GET" }, signIn.accessToken),
  );
  const result = signInAccount(answer, accountType, INVALID_CREDENTIALS);

  if ("error" in result) {
    if (answer.kind === "unreachable") console.error("[login] /auth/me unreachable", answer.detail);
    await signOutHere(supabase, "login");
  }
  return result;
}
