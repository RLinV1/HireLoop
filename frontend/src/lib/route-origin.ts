/**
 * The origin a browser used to reach this route ("http://localhost:3000"), for
 * a redirect from a route handler.
 *
 * `request.nextUrl.origin` is the address the Node server bound to. In the
 * Compose stack that is `HOSTNAME=0.0.0.0`, so every redirect built from it
 * sent the browser to `http://0.0.0.0:3000/...` (email confirm links, the
 * OAuth callbacks, `/go-home`). It is dead on Windows and drops the session
 * cookie on other hosts. The Host header is what the browser typed.
 *
 * Pure (no `next/headers`) so a test can call it.
 */
export function routeOrigin(request: {
  headers: Pick<Headers, "get">;
  nextUrl: { origin: string; protocol: string };
}): string {
  const host = request.headers.get("host");
  if (!host) return request.nextUrl.origin;
  const forwarded = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const protocol = forwarded || request.nextUrl.protocol.replace(/:$/, "") || "http";
  return `${protocol}://${host}`;
}
