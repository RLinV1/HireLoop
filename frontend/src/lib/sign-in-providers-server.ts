import "server-only";

import { googleClient } from "@/lib/google-oauth-start";
import { publicSetting } from "@/lib/public-settings";
import { ALL_ON, providersFromSettings, type SignInProviders } from "@/lib/sign-in-providers";

const READ_TIMEOUT_MS = 2000;
const KEEP_MS = 60_000;
const KEEP_FAILED_MS = 10_000;

let kept: { at: number; ttl: number; flags: SignInProviders | null } | null = null;

async function readSettings(): Promise<SignInProviders | null> {
  const url = publicSetting("NEXT_PUBLIC_SUPABASE_URL");
  const key = publicSetting("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!url || !key) return null;
  try {
    const response = await fetch(`${url.replace(/\/+$/, "")}/auth/v1/settings`, {
      headers: { apikey: key },
      cache: "no-store",
      signal: AbortSignal.timeout(READ_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return providersFromSettings(await response.json(), false);
  } catch {
    return null;
  }
}

/**
 * Which sign-in buttons to draw: the auth service's public settings, kept for
 * a minute. Unreadable settings show every button, so one failed request
 * never removes them from the live site; a button that cannot work then
 * ends on the sign-in screen's own message. Only these booleans leave
 * the server.
 */
export async function signInProviders(): Promise<SignInProviders> {
  const ownGoogle = googleClient() !== null;
  if (!kept || Date.now() - kept.at > kept.ttl) {
    const flags = await readSettings();
    kept = { at: Date.now(), ttl: flags ? KEEP_MS : KEEP_FAILED_MS, flags };
  }
  if (!kept.flags) return ALL_ON;
  return { ...kept.flags, google: kept.flags.google || ownGoogle };
}
