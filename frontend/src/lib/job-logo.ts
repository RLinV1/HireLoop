import { publicSetting } from "./public-settings.ts";

/**
 * Where a company's logo comes from (KAN-442). A plain module, not
 * `company-logo.tsx`'s: a server module builds a job's sources too, and it
 * cannot call a function a `"use client"` file exports.
 */

/** Brandfetch's CDN: a company's square icon by its website. Optional and off
 *  unless the self-hoster sets `BRANDFETCH_CLIENT_ID`
 *  (`selfhost/NO-PHONE-HOME.md`). */
export const BRANDFETCH = "https://cdn.brandfetch.io/";

/** Google's favicon service, which older rows still name as a job's logo
 *  (the scraper's and `added_logos`' favicon links). The page never loads it:
 *  the stack's own copy of the same icon stands in (`ownIcon`). */
export const GOOGLE_FAVICON = "https://www.google.com/s2/favicons?";

/** Where the web app serves a company website's icon from the stack
 *  (`app/company-logos/[domain]/route.ts`). */
export const OWN_ICON = "/company-logos/";

/** Where a logo may come from, best first. A single URL is a list of one. */
export type LogoSrc = string | readonly (string | null | undefined)[] | null | undefined;

/**
 * A job's logo sources, best first: Brandfetch's icon by the employer's own
 * website when the self-hoster turned it on, then the logo the employer
 * uploaded to its job board, then its website's own icon as the stack keeps
 * it. With none of them loading, the tile shows the company's initials.
 */
export function jobLogo(job: {
  logo_url: string | null;
  company_domain?: string | null;
}): (string | null)[] {
  const upload = job.logo_url?.startsWith(GOOGLE_FAVICON) ? null : job.logo_url;
  return [brandfetchLogo(job.company_domain), upload, ownIcon(job.company_domain)];
}

/** `fallback/404` answers 404 for a company Brandfetch has no logo of, so the
 *  tile moves on to the next source; its default is a made-up lettermark.
 *  Null without the client ID (the default). */
function brandfetchLogo(domain: string | null | undefined): string | null {
  const client = publicSetting("NEXT_PUBLIC_BRANDFETCH_CLIENT_ID");
  if (!domain || !client) return null;
  return `${BRANDFETCH}${encodeURIComponent(domain)}/fallback/404/icon?c=${encodeURIComponent(client)}`;
}

/** The company website's icon, read once and kept by the stack's API. */
function ownIcon(domain: string | null | undefined): string | null {
  return domain ? `${OWN_ICON}${encodeURIComponent(domain)}?v=2` : null;
}
