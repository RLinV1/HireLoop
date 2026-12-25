/**
 * Whether a POST /api/sign-out (./route.ts) may run: not from another
 * site's page. A browser says where a request came from in Sec-Fetch-Site;
 * the desktop app's own request, from its main process, says "none" or
 * nothing. The sb-* cookies are SameSite=Lax, so another site's form post
 * carries no session anyway: this is a second lock. Pure so a test can call it.
 */
export function signOutAllowed(headers: Pick<Headers, "get">): boolean {
  const site = headers.get("sec-fetch-site");
  return site === null || site === "none" || site === "same-origin";
}
