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
  /** When its password was last sent in the clear; only the list fills it. */
  last_revealed_at?: string | null;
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

/**
 * The Password Manager's Edit: a new name, email or password for a saved
 * sign-in. A blank password keeps the saved one. The site stays: a sign-in
 * for another site is a new row.
 */
export async function editSiteAccount(
  id: string,
  input: { label: string; login: string; password: string },
): Promise<{ account: SiteAccount | null; error: string | null }> {
  const login = input.login.trim();
  if (!login) return { account: null, error: "Enter your email or user name." };
  if (input.password.length > 500) return { account: null, error: "That password is too long." };
  const body: { label: string; login: string; password?: string } = {
    label: input.label.trim(),
    login,
  };
  if (input.password) body.password = input.password;
  const { data, error } = await siteAccountsCall<SiteAccount>(`/${encodeId(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return { account: data, error };
}

export async function deleteSiteAccount(id: string): Promise<{ error: string | null }> {
  const { error } = await siteAccountsCall<null>(`/${encodeId(id)}`, { method: "DELETE" });
  return { error };
}

/**
 * Saves an account the student typed in (the Password Manager's Add).
 * With no password the server makes a strong one and answers it once.
 */
export async function addSiteAccount(input: {
  site: string;
  label: string;
  login: string;
  password: string;
}): Promise<{ account: SiteAccount | null; made: string | null; error: string | null }> {
  const site = input.site.trim();
  const login = input.login.trim();
  if (!site || !login)
    return { account: null, made: null, error: "Enter the site and your email or user name." };
  const { data, error } = await siteAccountsCall<{ account: SiteAccount; password: string | null }>(
    "",
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        site,
        label: input.label.trim(),
        login,
        password: input.password ? input.password : null,
      }),
    },
  );
  return { account: data?.account ?? null, made: data?.password ?? null, error };
}
