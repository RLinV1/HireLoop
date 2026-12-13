import { NextResponse, type NextRequest } from "next/server";

import { extractErrorMessage, apiFetch } from "@/lib/auth";
import { routeOrigin } from "@/lib/route-origin";
import { getApplicantSession } from "@/lib/session";

/**
 * Where the API's /gmail/oauth/callback sends the browser after Google. It
 * finishes the connection with the signed-in user's own token, and the API
 * refuses a state that names another account. That binds the flow to this
 * browser's session, so a victim cannot be made to finish someone else's
 * consent link (login CSRF). Always ends on Settings with
 * ?gmail=connected or ?gmail=error&gmail_error=<line>.
 */
export const dynamic = "force-dynamic";

function back(request: NextRequest, result: string, message?: string) {
  const url = new URL("/settings/notifications", routeOrigin(request));
  url.searchParams.set("gmail", result);
  if (message) url.searchParams.set("gmail_error", message.slice(0, 200));
  return NextResponse.redirect(url, 303);
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  let session: { id: string; token: string };
  try {
    session = await getApplicantSession();
  } catch {
    return NextResponse.redirect(new URL("/login", routeOrigin(request)), 303);
  }
  try {
    const res = await apiFetch(
      `/applicants/${session.id}/gmail/oauth/complete`,
      {
        method: "POST",
        body: JSON.stringify({
          state: q.get("state") ?? "",
          code: q.get("code"),
          error: q.get("error"),
        }),
      },
      session.token,
    );
    if (!res.ok) return back(request, "error", await extractErrorMessage(res));
    return back(request, "connected");
  } catch {
    return back(request, "error", "Gmail sign-in failed. Try Connect again.");
  }
}
