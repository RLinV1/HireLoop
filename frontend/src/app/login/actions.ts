"use server";

import { redirect } from "next/navigation";

import { homePath } from "@/lib/auth";
import { passwordSignIn } from "@/lib/password-sign-in";
import { signInNext } from "@/lib/sign-in-next";
import { verifyTurnstile } from "@/lib/verify-turnstile";

// `email` round-trips the submitted value back into the form on failure.
// React resets a useActionState-bound form's uncontrolled fields once the
// action completes, wrong password included, so without this the email a
// user just typed would vanish along with the error telling them it failed.
// `password` deliberately isn't carried back — echoing a submitted password
// into a form field is the one field worth losing on a failed attempt.
export type LoginState = { error: string | null; email: string };

// login with supabase Auth
export async function signIn(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const email = formData.get("email");
  const emailValue = typeof email === "string" ? email : "";
  const password = formData.get("password");

  const captchaError = await verifyTurnstile(formData, "login");
  if (captchaError) return { error: captchaError, email: emailValue };

  const result = await passwordSignIn(
    emailValue,
    typeof password === "string" ? password : "",
    formData.get("accountType"),
  );
  if ("error" in result) return { error: result.error, email: emailValue };

  redirect(signInNext(formData.get("next")) ?? homePath(result.account));
}
