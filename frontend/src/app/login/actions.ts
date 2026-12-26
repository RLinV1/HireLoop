"use server";

import { redirect } from "next/navigation";

import { homePath } from "@/lib/auth";
import { passwordSignIn } from "@/lib/password-sign-in";
import { signInNext } from "@/lib/sign-in-next";
import { turnstilePassed } from "@/lib/turnstile-answer";

const TURNSTILE_SECRET = process.env.TURNSTILE_SECRET_KEY;
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

/** Null when the token passes, else the message to show. Same 5s limit and
 *  messages as the API's _verify_turnstile, so a slow or down Cloudflare
 *  reads as a retry, not a crashed action. */
async function verifyTurnstile(token: string | null): Promise<string | null> {
  if (!TURNSTILE_SECRET) return null; // skip in local dev
  if (!token || token.length > 2048) return "CAPTCHA verification required.";
  try {
    const resp = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: TURNSTILE_SECRET, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    const data = await resp.json();
    return turnstilePassed(data, "login", SITE_URL)
      ? null
      : "CAPTCHA verification failed. Please try again.";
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

  const result = await passwordSignIn(
    emailValue,
    typeof password === "string" ? password : "",
    formData.get("accountType"),
  );
  if ("error" in result) return { error: result.error, email: emailValue };

  redirect(signInNext(formData.get("next")) ?? homePath(result.account));
}
