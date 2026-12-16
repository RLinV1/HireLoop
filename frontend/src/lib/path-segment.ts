/**
 * One value as one segment of an API path. A server action is an endpoint any
 * page script can call with any argument, and `encodeURIComponent` leaves "."
 * and ".." as they are, which fetch then resolves ("/resumes/.." is the
 * applicant's own path). Those, and an empty value, become "-", which no
 * route takes as an id.
 */
export function pathSegment(value: string): string {
  const segment = encodeURIComponent(value);
  return segment === "" || segment === "." || segment === ".." ? "-" : segment;
}

/**
 * An address from the server that a page renders as a link out: http or
 * https only, with no user name or password in it. Null for anything else,
 * so the page shows the text without a link.
 */
export function externalHref(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url.trim());
    if (!/^https?:$/.test(parsed.protocol) || parsed.username || parsed.password) return null;
    return parsed.href;
  } catch {
    return null;
  }
}
