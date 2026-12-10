/**
 * A Supabase URL the browser is sent to (an OAuth provider's start, built by
 * signInWithOAuth on NEXT_PUBLIC_SUPABASE_URL), at the address a browser can
 * open. Self-hosted, the web server reaches Supabase inside Docker
 * (http://supabase:8000, selfhost/docker-compose.yml), which no browser
 * resolves; SUPABASE_PUBLIC_URL (server-side, read at runtime) names the same
 * gateway as browsers reach it. Unset, or another host: unchanged.
 */
export function supabaseUrlForBrowser(
  url: string,
  internal = process.env.NEXT_PUBLIC_SUPABASE_URL,
  pub = process.env.SUPABASE_PUBLIC_URL,
): string {
  const from = internal?.replace(/\/+$/, "");
  const to = pub?.replace(/\/+$/, "");
  if (!from || !to || from === to) return url;
  if (url === from || url.startsWith(`${from}/`) || url.startsWith(`${from}?`)) {
    return to + url.slice(from.length);
  }
  return url;
}
