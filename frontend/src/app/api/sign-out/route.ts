import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

import { publicSetting } from "@/lib/public-settings";
import { sessionCookieWrites } from "@/lib/supabase/cookies";

import { signOutAllowed } from "./allowed";

/**
 * POST /api/sign-out: ends this browser's session at Supabase (local scope:
 * the account's other browsers stay signed in) and deletes its cookies.
 * The desktop app calls it from File > Change Server, before it clears its
 * cookie jar (desktop/CLAUDE.md), so the session it leaves is over, not only
 * forgotten. The website's own Sign Out stays the server action in
 * app/actions.ts.
 *
 * Builds its own Supabase client, as api/session/refresh does: a route
 * handler can write cookies, and createSupabaseServerClient() would drop
 * the deletions. 204 whether or not a session was there; a failed revoke is
 * logged, never answered. Nothing in the answer.
 */
export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store" };

export async function POST(request: NextRequest) {
  if (!signOutAllowed(request.headers)) {
    return new NextResponse(null, { status: 403, headers: HEADERS });
  }
  const response = new NextResponse(null, { status: 204, headers: HEADERS });
  const url = publicSetting("NEXT_PUBLIC_SUPABASE_URL");
  const key = publicSetting("NEXT_PUBLIC_SUPABASE_ANON_KEY");
  if (!url || !key) return response;

  let pending: { name: string; value: string; options: CookieOptions }[] = [];
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (cookiesToSet) => {
        pending = cookiesToSet;
      },
    },
  });
  try {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) console.error("[api/sign-out] sign_out_failed", error.code ?? error.message);
  } catch (error) {
    console.error("[api/sign-out] sign_out_failed", error);
  }
  for (const { name, value, options } of sessionCookieWrites(pending)) {
    response.cookies.set(name, value, options);
  }
  return response;
}
