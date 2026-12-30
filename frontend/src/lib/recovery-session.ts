/**
 * Whether a session came from an email link a short while ago, which is what
 * lets /login/new-password set a password without asking for the old one.
 *
 * Supabase Auth writes how a session signed in into the token's `amr` claim
 * (signed, so a browser can't forge it). A password reset link that goes
 * through the PKCE code exchange says `recovery`; a `token_hash` link checked
 * with verifyOtp says `otp`, for every email link type. Both prove the person
 * holds the account's inbox. A session from a password, Google or a refreshed
 * old token says neither, so it can't skip the current password here
 * (Settings > Sign-In & Security asks for it). The window keeps a session that
 * once came from a link from changing the password hours later, for example
 * on a shared computer left signed in.
 */
export const RECOVERY_WINDOW_SECONDS = 30 * 60;

const LINK_METHODS = new Set(["recovery", "otp"]);

type AmrEntry = { method?: unknown; timestamp?: unknown };

export function recentEmailLinkSignIn(
  claims: { amr?: unknown } | null | undefined,
  nowSeconds: number = Math.floor(Date.now() / 1000),
): boolean {
  const amr = claims?.amr;
  if (!Array.isArray(amr)) return false;
  return amr.some((entry: AmrEntry) => {
    if (!entry || typeof entry !== "object") return false;
    if (typeof entry.method !== "string" || !LINK_METHODS.has(entry.method)) return false;
    if (typeof entry.timestamp !== "number" || !Number.isFinite(entry.timestamp)) return false;
    const age = nowSeconds - entry.timestamp;
    return age >= -60 && age <= RECOVERY_WINDOW_SECONDS;
  });
}
