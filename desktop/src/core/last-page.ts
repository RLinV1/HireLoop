import { pathOnSite } from "./web-address.ts";

const PAGE =
  /^\/(home|jobs|applications|auto-apply|calendar|companies|cover-letters|experiences|help|inbox|profile|resumes|search|settings)(\/[\w.~%:-]+)*$/;

// A segment the URL parser or the website reads as "." or ".." (%2e counts,
// as URL() resolves it), or a Google sign-in's finish page.
const REFUSED = new Set([".", "..", "gmail-finish", "calendar-finish"]);

/** A page of the website's own, by its path under the site (`/jobs/42`), or null. */
export function parseLastPage(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 300 || !PAGE.test(value)) return null;
  for (const part of value.split("/")) {
    let plain: string;
    try {
      plain = decodeURIComponent(part);
    } catch {
      return null;
    }
    if (REFUSED.has(plain.toLowerCase())) return null;
  }
  return value;
}

/** The page to keep for the website at `web` showing `url`, or null (any other page clears it). */
export function lastPageOf(url: string, web: string): string | null {
  const page = pathOnSite(url, web);
  return page === null ? null : parseLastPage(page);
}

/** `page` when it opens as itself under the website at `web` (its origin and its path), or undefined. */
export function startPageAt(web: string, page: string | null): string | undefined {
  const kept = parseLastPage(page);
  return kept !== null && pathOnSite(`${web}${kept}`, web) === kept ? kept : undefined;
}
