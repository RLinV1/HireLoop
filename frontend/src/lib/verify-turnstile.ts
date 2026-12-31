import "server-only";

import { publicSetting } from "./public-settings";
import { turnstilePassed, type TurnstileAction } from "./turnstile-answer";

const TURNSTILE_SECRET = process.env.TURNSTILE_SECRET_KEY;
const TURNSTILE_VERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const SITE_URL = publicSetting("NEXT_PUBLIC_SITE_URL") || "http://localhost:3000";

/** Null when the token passes, else the message to show. Same 5s limit and
 *  messages as the API's _verify_turnstile, so a slow or down Cloudflare
 *  reads as a retry, not a crashed action. */
export async function verifyTurnstile(
  formData: FormData,
  action: TurnstileAction,
): Promise<string | null> {
  if (!TURNSTILE_SECRET) return null; // skip in local dev
  const token = formData.get("cf-turnstile-response");
  if (typeof token !== "string" || !token || token.length > 2048)
    return "CAPTCHA verification required.";
  try {
    const resp = await fetch(TURNSTILE_VERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret: TURNSTILE_SECRET, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    const data = await resp.json();
    return turnstilePassed(data, action, SITE_URL)
      ? null
      : "CAPTCHA verification failed. Please try again.";
  } catch (error) {
    console.error(`[${action}] Turnstile verification request failed:`, error);
    return "CAPTCHA verification is temporarily unavailable. Please try again.";
  }
}
