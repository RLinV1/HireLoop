"use server";

import { redirect } from "next/navigation";

import { readAnswer, signInAccount } from "@/lib/api-answer";
import { apiFetch, homePath, type AuthenticatedAccount } from "@/lib/auth";
import { signInNext } from "@/lib/sign-in-next";
import { signOutHere } from "@/lib/sign-out-here";
import { createSupabaseServerClient } from "@/lib/supabase/server";

const TURNSTILE_SECRET = process.env.TURNSTILE_SECRET_KEY;
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";

/** Null when the token passes, else the message to show. Same 5s limit and
 *  messages as the API's _verify_turnstile, so a slow or down Cloudflare
 *  reads as a retry, not a crashed action. */
async function verifyTurnstile(token: string | null): Promise<string | null> {
  if (!TURNSTILE_SECRET) return null; // skip in local dev
  if (!token) return "CAPTCHA verification required.";
  try {
    const resp = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: TURNSTILE_SECRET, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    const data = await resp.json();
    return data.success === true ? null : "CAPTCHA verification failed. Please try again.";
  } catch (error) {
    console.error("[login] Turnstile verification request failed:", error);
    return "CAPTCHA verification is temporarily unavailable. Please try again.";
  }
}

// `email` round-trips the submitted value back into the form on failure.
// React resets a useActionState-bound form's uncontrolled fields once the
// action completes, wrong password included, so without this the email a
// user just typed would vanish along with the error telling them it failed.
// `password` deliberately isn't carried back — echoing a submitted password
// into a form field is the one field worth losing on a failed attempt.
export type LoginState = { error: string | null; email: string };

// Same message for a wrong password, an unknown email and the wrong account
// type — telling them apart lets anyone enumerate registered addresses.
const INVALID_CREDENTIALS = "Invalid email or password.";

// login with supabase Auth
export async function signIn(_prevState: LoginState, formData: FormData): Promise<LoginState> {
  const email = formData.get("email");
  const emailValue = typeof email === "string" ? email : "";
  const password = formData.get("password");

  const turnstileToken = formData.get("cf-turnstile-response");
  const captchaError = await verifyTurnstile(
    typeof turnstileToken === "string" ? turnstileToken : null,
  );
  if (captchaError) return { error: captchaError, email: emailValue };

  const supabase = await createSupabaseServerClient();

  // attempt to login and get the cookie
  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailValue.trim().toLowerCase(), // all email is saved with lowercase in db
    password: typeof password === "string" ? password : "",
  });

  if (error) {
    const message = error.code === "invalid_credentials" ? INVALID_CREDENTIALS : error.message;
    return { error: message, email: emailValue };
  }

  // get user information. Supabase has set the session cookie by now, so
  // every way this can fail signs it out again: the wrong account type, a
  // refusal, and an API that gave no answer (down, past the 10 s read
  // limit, or a body that isn't JSON), which used to throw out of the
  // action and leave the student half signed in (lib/api-answer.ts).
  const answer = await readAnswer<AuthenticatedAccount>(() =>
    apiFetch("/auth/me", { method: "GET" }, data.session.access_token),
  );
  const result = signInAccount(answer, formData.get("accountType"), INVALID_CREDENTIALS);

  if ("error" in result) {
    if (answer.kind === "unreachable") console.error("[login] /auth/me unreachable", answer.detail);
    await signOutHere(supabase, "login");
    return { error: result.error, email: emailValue };
  }

  redirect(signInNext(formData.get("next")) ?? homePath(result.account));
}
