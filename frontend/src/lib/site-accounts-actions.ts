"use server";

import { encodeId, siteAccountsCall } from "@/lib/applicant-call";

/**
 * The student's sign-ins on hiring systems' sites (backend
 * routers/site-accounts.py): the email and password the extension filled
 * on a site's Create Account form. The list holds no passwords; Show reads
 * one on request (`revealSitePassword`), so a password is never in the page
 * until the student asks for it. Every call goes through siteAccountsCall:
 * identity from the session, never an argument.
 */

export type SiteAccount = {
  id: string;
  site: string;
  label: string;
  login: string;
  sign_in_url: string;
  created_at: string;
  updated_at: string;
  last_filled_at: string | null;
};

export async function getSiteAccounts(): Promise<{
  accounts: SiteAccount[] | null;
  error: string | null;
}> {
  const { data, error } = await siteAccountsCall<SiteAccount[]>("");
  return { accounts: data, error };
}

export async function revealSitePassword(
  id: string,
): Promise<{ password: string | null; error: string | null }> {
  const { data, error } = await siteAccountsCall<{ password: string }>(
    `/${encodeId(id)}/password`,
    {
      method: "GET",
      cache: "no-store",
    },
  );
  return { password: data?.password ?? null, error };
}

/** The student changed the password on the site itself: save the new one. */
export async function saveSitePassword(
  id: string,
  password: string,
): Promise<{ error: string | null }> {
  if (!password || password.length > 500)
    return { error: "Enter the password you set on the site." };
  const { error } = await siteAccountsCall<SiteAccount>(`/${encodeId(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ password }),
  });
  return { error };
}

export async function deleteSiteAccount(id: string): Promise<{ error: string | null }> {
  const { error } = await siteAccountsCall<null>(`/${encodeId(id)}`, { method: "DELETE" });
  return { error };
}
