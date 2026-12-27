"use server";

import { redirect } from "next/navigation";

import { readAnswer } from "@/lib/api-answer";
import { apiFetch, homePath, type AuthenticatedAccount } from "@/lib/auth";
import { PASSWORD_SET } from "@/lib/has-password";
import { passwordProblem } from "@/lib/password-check";
import { getAccessToken } from "@/lib/session";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type NewPasswordState = { error: string | null };

export async function updatePassword(
  _prev: NewPasswordState,
  formData: FormData,
): Promise<NewPasswordState> {
  const password = formData.get("password");
  if (typeof password !== "string" || !password) {
    return { error: "Please enter a new password." };
  }

  const token = await getAccessToken();
  if (!token) return { error: "Your reset link has expired. Please ask for a new one." };
  const problem = await passwordProblem(password, token);
  if (problem) return { error: problem };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password, data: PASSWORD_SET });

  if (error) {
    return { error: error.message };
  }

  // Redirect to the account's home page, same as the login flow. The new
  // password is saved by now, so an API that gave no answer only costs the
  // pick of a page: it goes to Home, whose own check takes it from there,
  // and never throws out of the action, which told the student the change
  // failed when it had not (lib/api-answer.ts). The session stays: it is
  // the student's own.
  const session = (await supabase.auth.getSession()).data.session;
  if (session) {
    const answer = await readAnswer<AuthenticatedAccount | null>(() =>
      apiFetch("/auth/me", { method: "GET" }, session.access_token),
    );
    if (answer.kind === "ok" && answer.body) redirect(homePath(answer.body));
    if (answer.kind === "unreachable") {
      console.error("[new-password] /auth/me unreachable", answer.detail);
    }
  }

  redirect("/home");
}
