import { withReadTimeout } from "@/lib/api-timeout";
import { pathSegment } from "@/lib/path-segment";

const API_URL = process.env.API_URL ?? "http://localhost:8000";

/** The first ask for a domain reads the company's website (the API gives
 *  that read 20 seconds); every later one is served from the stack. */
const FIRST_READ_MS = 30_000;

/**
 * A company's logo, the icon of its own website, as the API keeps it
 * (`backend/app/routers/company_logos.py`). The browser can't reach the API
 * itself, so a card's `<img>` loads it here (`lib/job-logo.ts`). Public, like
 * the Jobs page: the API answers only for a domain some posting names, and a
 * 404 or a failed read makes the card show the company's initials.
 */
export async function GET(_request: Request, ctx: RouteContext<"/company-logos/[domain]">) {
  const { domain } = await ctx.params;
  let answer: Response;
  try {
    answer = await fetch(
      `${API_URL}/company-logos/${pathSegment(domain)}`,
      withReadTimeout({}, FIRST_READ_MS),
    );
  } catch {
    return new Response(null, { status: 404 });
  }
  if (!answer.ok) {
    return new Response(null, {
      status: 404,
      headers: { "Cache-Control": answer.headers.get("Cache-Control") ?? "no-store" },
    });
  }
  const headers = new Headers();
  for (const name of [
    "Content-Type",
    "Cache-Control",
    "Content-Security-Policy",
    "X-Content-Type-Options",
  ]) {
    const value = answer.headers.get(name);
    if (value) headers.set(name, value);
  }
  return new Response(answer.body, { status: 200, headers });
}
