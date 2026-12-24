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
  /** A live web search model is set, so "Search the web" is offered. */
  web_search?: boolean;
  known?: KnownPerson[];
  known_total?: number;
  can_import?: boolean;
};

/** Someone a live web search found (`POST /connections/search`), with the
 *  page that names them. Shown once; HireLoop keeps no copy. */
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
