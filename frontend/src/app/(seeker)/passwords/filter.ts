import type { SiteAccount } from "@/lib/site-accounts-actions";

/** What a row shows as its name: the label the student gave it, else the
 *  site's address. */
export function accountName(account: Pick<SiteAccount, "label" | "site">): string {
  return account.label && account.label !== account.site ? account.label : account.site;
}

/**
 * The Password Manager's search: every word the student typed must appear
 * in the row's name, site address or email (any case). A blank search keeps
 * every row. Passwords are never searched: the list never holds them.
 */
export function filterAccounts<T extends Pick<SiteAccount, "label" | "site" | "login">>(
  accounts: readonly T[],
  query: string,
): T[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [...accounts];
  return accounts.filter((account) => {
    const text = `${account.label} ${account.site} ${account.login}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

/** The registered domain of a site's host ("acme.wd5.myworkdayjobs.com" →
 *  "myworkdayjobs.com"), for its icon from the stack's logo cache. Two
 *  labels, or three when the last two look like a country suffix
 *  ("co.uk"). Null for an address with no dot. */
export function siteDomain(site: string): string | null {
  let host = site.trim().toLowerCase();
  try {
    host = new URL(host.includes("://") ? host : `https://${host}`).hostname;
  } catch {
    return null;
  }
  const labels = host
    .replace(/^www\./, "")
    .split(".")
    .filter(Boolean);
  if (labels.length < 2) return null;
  const second = labels[labels.length - 2];
  const keep = labels.length > 2 && /^(co|com|org|net|ac|gov|edu)$/.test(second) ? 3 : 2;
  return labels.slice(-keep).join(".");
}
