"use server";

import { apiGet } from "@/lib/api";
import { apiFetch, extractErrorMessage } from "@/lib/auth";
import type { AutoApplySettings } from "@/lib/auto-apply-settings";
import { getApplicantSession } from "@/lib/session";

/** The student's settings, or null when the API can't say (the switches
 *  then show an error, never a made-up state). */
export async function getAutoApplySettings(): Promise<AutoApplySettings | null> {
  try {
    const { id, token } = await getApplicantSession();
    const res = await apiGet(`/applicants/${id}/auto-apply/settings`, token);
    if (!res.ok) return null;
    return (await res.json()) as AutoApplySettings;
  } catch {
    return null;
  }
}

const KEYS = [
  "submit_for_me",
  "submit_without_review",
  "create_account_for_me",
  "swipe_deck",
] as const;

/** Saves one setting, over what the API has now (the API takes the whole
 *  object), and answers what it kept. Two switches flipped one after the
 *  other each keep the other's change. */
export async function saveAutoApplySetting(
  name: keyof AutoApplySettings,
  value: boolean,
): Promise<{ settings: AutoApplySettings | null; error: string | null }> {
  if (!(KEYS as readonly string[]).includes(name))
    return { settings: null, error: "Unknown setting." };
  try {
    const { id, token } = await getApplicantSession();
    const path = `/applicants/${id}/auto-apply/settings`;
    const now = await apiGet(path, token);
    if (!now.ok) return { settings: null, error: await extractErrorMessage(now) };
    const current = (await now.json()) as AutoApplySettings;
    const body: AutoApplySettings = {
      submit_for_me: Boolean(current.submit_for_me),
      create_account_for_me: Boolean(current.create_account_for_me),
      submit_without_review: Boolean(current.submit_without_review),
      swipe_deck: Boolean(current.swipe_deck),
      [name]: Boolean(value),
    };
    const res = await apiFetch(path, { method: "PUT", body: JSON.stringify(body) }, token);
    if (!res.ok) return { settings: null, error: await extractErrorMessage(res) };
    return { settings: (await res.json()) as AutoApplySettings, error: null };
  } catch {
    return { settings: null, error: "Could not reach the server." };
  }
}
