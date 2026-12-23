// The HireLoop website's address, which the app's HireLoop tab shows, and
// the check that keeps that view on the website.
//
// The API names the website in /autofill/config (`web_url`, the server's
// WEB_URL). A self-hosted stack's default is http://localhost:3000. On the
// computer that runs the stack that is right; when the API was reached at
// another host (a home server), the guess is the API's host with the
// website's port (http://192.168.1.20:8000 gives http://192.168.1.20:3000).

import { InvalidAddress, isLoopbackHost, isPrivateHost, parseServerAddress } from "./server-address.ts";

/** The website's address for this API, or null when `web_url` isn't one. */
export function guessWebAddress(webUrl: string | undefined | null, serverAddress: string): string | null {
  if (!webUrl || !webUrl.trim()) return null;
  let web: URL;
  try {
    web = new URL(parseServerAddress(webUrl));
  } catch {
    return null;
  }
  let server: URL;
  try {
    server = new URL(serverAddress);
  } catch {
    return strip(web);
  }
  if (!isLoopbackHost(web.hostname) || isLoopbackHost(server.hostname)) return strip(web);
  const scheme = isPrivateHost(server.hostname) ? web.protocol : "https:";
  const port = web.port ? `:${web.port}` : "";
  return `${scheme}//${server.hostname}${port}${web.pathname.replace(/\/+$/, "")}`;
}

/** The address the user typed for the website, checked as the API's is. */
export function parseWebAddress(input: string): string {
  try {
    return parseServerAddress(input);
  } catch (e) {
    // The API's own wording names the API; the rest (https only outside home, no ? or #) holds as it is.
    if (e instanceof InvalidAddress && /API address|isn't a web address/.test(e.message)) {
      throw new InvalidAddress("Enter your HireLoop website's address, such as http://192.168.1.20:3000.");
    }
    throw e;
  }
}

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

/** Only an http or https address with a host opens in the browser. */
export function isWebAddress(url: string): boolean {
  try {
    const u = new URL(url);
    return (u.protocol === "http:" || u.protocol === "https:") && !!u.hostname && !u.username && !u.password;
  } catch {
    return false;
  }
}

function strip(u: URL): string {
  return `${u.protocol}//${u.host}${u.pathname.replace(/\/+$/, "")}`;
}
