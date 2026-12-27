// The server's address, the live site's unless the applicant sets their own: checked, normalized, and turned into the
// one host permission the extension asks for. Pure; shared by the side panel and
// the service worker, and unit tested.
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.jfhServer = api;
})(globalThis, function () {
  "use strict";

  const DEFAULT_API_URL = "https://api.gethireloop.me";
  const DEFAULT_WEB_URL = "https://gethireloop.me";

  // Plain http is allowed only where it can't cross the internet: this
  // computer and private networks. Anywhere else a password would travel in
  // the clear.
  function isLocalHost(hostname) {
    const h = hostname.replace(/^\[|\]$/g, "").toLowerCase();
    if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h === "::1") return true;
    if (/^(?!0x)[a-z0-9_-]*[a-z][a-z0-9_-]*$/.test(h)) return true;
    const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
    if (!m) return false;
    const [a, b] = [Number(m[1]), Number(m[2])];
    return a === 127 || a === 10 || (a === 192 && b === 168) || (a === 172 && b >= 16 && b <= 31);
  }

  /**
   * {ok, base, origin, pattern} for an address the applicant typed, or
   * {ok: false, error}. `base` keeps a path prefix (an API served under
   * /api), without a trailing slash; `pattern` is the host permission.
   */
  function normalizeServer(input) {
    let raw = String(input || "").trim();
    if (!raw) return { ok: false, error: "Enter your server's API address." };
    if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = `${isLocalHost(raw.split(/[/:]/)[0]) ? "http" : "https"}://${raw}`;
    let url;
    try {
      url = new URL(raw);
    } catch {
      return { ok: false, error: "That isn't a web address." };
    }
    if (url.protocol !== "http:" && url.protocol !== "https:") return { ok: false, error: "Use an http:// or https:// address." };
    if (url.username || url.password) return { ok: false, error: "Leave the user name and password out of the address." };
    if (url.protocol === "http:" && !isLocalHost(url.hostname)) {
      return { ok: false, error: "Use https:// for a server that isn't on this computer or your local network." };
    }
    const path = url.pathname.replace(/\/+$/, "");
    const origin = `${url.protocol}//${url.host}`;
    return { ok: true, base: `${origin}${path}`, origin, pattern: `${url.protocol}//${url.hostname}/*` };
  }

  return { normalizeServer, isLocalHost, DEFAULT_API_URL, DEFAULT_WEB_URL };
});
