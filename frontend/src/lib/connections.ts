/**
 * Possible connections for one job (`GET /jobs/{id}/connections`,
 * docs/connections.md): the people its posting names and people searches
 * the user opens in their own browser. Pure, so `connections.test.ts` can
 * run it under Node.
 */

import type { KnownPerson } from "./known-people";

export type ConnectionKind = "recruiter" | "hiring_team" | "peers" | "alumni" | "company";

export type PostingContact = {
  role: string;
  name: string | null;
  email: string | null;
  /** On a company's list: the posting that names them. */
  job_id?: string | null;
  job_title?: string | null;
};

export type SearchLink = { kind: ConnectionKind; label: string; why: string; url: string };

export type Connections = {
  company: string;
  title: string;
  schools: string[];
  contacts: PostingContact[];
  searches: SearchLink[];
  job_posting_id: string | null;
  /** The user can search the web for people here: their own API key, or the
   *  server's search model. */
  web_search?: boolean;
  known?: KnownPerson[];
  known_total?: number;
  can_import?: boolean;
  found?: FoundPerson[];
  found_at?: string | null;
  claude_prompt?: string | null;
  company_domain?: string | null;
};

/** Someone a live web search found (`POST /connections/search`), with the
 *  page that names them. Kept for the user who asked. */
export type FoundPerson = {
  name: string;
  title: string;
  kind: ConnectionKind;
  why: string;
  source_url: string;
};

export function hasConnections(connections: Connections | null): boolean {
  if (connections == null) return false;
  const { contacts, searches, known = [] } = connections;
  return contacts.length + searches.length + known.length > 0;
}

/** Whom a note or a web search is about: a job posting, or a company alone. */
export type ConnectionsTarget = { jobId: string } | { company: string };

/** The only hosts a search link may open. The API builds every link; this
 *  check keeps a changed or bad answer from drawing a link to anywhere else. */
const SEARCH_HOSTS = new Set(["www.linkedin.com", "www.google.com"]);

/** The link, when it is an https address on a search host; else null. */
export function searchHref(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && SEARCH_HOSTS.has(parsed.hostname) ? parsed.href : null;
  } catch {
    return null;
  }
}

/** A mailto: for a posting's address, when it reads as one; else null. */
export function mailHref(email: string | null): string | null {
  if (!email || !/^[^\s@<>"]+@[^\s@<>"]+\.[A-Za-z]{2,24}$/.test(email)) return null;
  return `mailto:${email}`;
}

/** Who a drafted note is for, as the API's note request names it: the
 *  school for an alumni search (the label's text before " alumni at "). */
export function noteTarget(link: SearchLink): { kind: ConnectionKind; school: string | null } {
  if (link.kind !== "alumni") return { kind: link.kind, school: null };
  const at = link.label.lastIndexOf(" alumni at ");
  return { kind: "alumni", school: at > 0 ? link.label.slice(0, at) : null };
}

/** Someone's LinkedIn: their profile when `href` is one, else a LinkedIn
 *  search for their name at the company, never a guessed profile. */
export function linkedInFor(name: string, company: string, href: string | null) {
  if (href) {
    const { hostname, pathname } = new URL(href);
    if (/(^|\.)linkedin\.com$/.test(hostname) && pathname.startsWith("/in/")) {
      return { href, profile: true };
    }
  }
  const query = new URLSearchParams({ keywords: `${name} ${company}` });
  return { href: `https://www.linkedin.com/search/results/people/?${query}`, profile: false };
}

/** A web search's source page, when it is an https address; else null.
 *  Any site may name a person, so only the scheme is checked. */
export function sourceHref(url: string): string | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname.includes(".") ? parsed.href : null;
  } catch {
    return null;
  }
}
