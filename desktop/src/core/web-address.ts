// The check that keeps the window on the HireLoop website.

/**
 * Whether `url` is a page of the website at `web`: same scheme, host and
 * port, and no user name. Anything else (another site, a sign-in with
 * Google, a storage download link) leaves the app for the browser.
 */
export function sameSite(url: string, web: string): boolean {
  let a: URL;
  let b: URL;
  try {
    a = new URL(url);
    b = new URL(web);
  } catch {
    return false;
  }
  if (a.protocol !== "https:" && a.protocol !== "http:") return false;
  if (a.username || a.password) return false;
  return a.protocol === b.protocol && a.host === b.host;
}

/**
 * The path of `url` inside the website at `web`, as the website's own pages
 * name it: with the site's own path taken off when it is served under one
 * (`https://host/hireloop/login` is `/login`). Only a whole segment counts, so
 * `/hireloopx/login` is not under `/hireloop`. Null for another site, or a
 * page of the same host outside the site's path.
 */
export function pathOnSite(url: string, web: string): string | null {
  if (!sameSite(url, web)) return null;
  let page: string;
  let base: string;
  try {
    page = new URL(url).pathname;
    base = new URL(web).pathname.replace(/\/+$/, "");
  } catch {
    return null;
  }
  if (!base) return page;
  if (page === base) return "/";
  return page.startsWith(`${base}/`) ? page.slice(base.length) : null;
}

/** Only an http or https address with a host opens in the browser. */
export function isWebAddress(url: string): boolean {
  try {
    const u = new URL(url);
    return (u.protocol === "http:" || u.protocol === "https:") && !!u.hostname && !u.username && !u.password;
  } catch {
    return false;
  }
}

const MAIL_FIELDS = new Set(["to", "cc", "bcc", "subject", "body"]);

export function isMailLink(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "mailto:" || !(u.pathname || u.searchParams.get("to"))) return false;
    return [...u.searchParams.keys()].every((k) => MAIL_FIELDS.has(k.toLowerCase()));
  } catch {
    return false;
  }
}
