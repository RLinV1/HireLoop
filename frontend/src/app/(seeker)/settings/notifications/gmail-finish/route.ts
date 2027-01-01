import { NextResponse, type NextRequest } from "next/server";

import { extractErrorMessage, apiFetch } from "@/lib/auth";
import { gmailErrorCode } from "@/lib/gmail-connect-errors";
import { pathSegment } from "@/lib/path-segment";
import { routeOrigin } from "@/lib/route-origin";
import { GMAIL_FINISH_PATH, withNext } from "@/lib/sign-in-next";
import { getApplicantSession } from "@/lib/session";

/**
 * Where the API's /gmail/oauth/callback sends the browser after Google. It
 * finishes the connection with the signed-in user's own token, and the API
 * refuses a state that names another account. That binds the flow to this
 * browser's session, so a victim cannot be made to finish someone else's
 * consent link (login CSRF). Always ends on Settings > Integrations with
 * ?gmail=connected or ?gmail=error&gmail_error=<code>.
 */
export const dynamic = "force-dynamic";

function back(request: NextRequest, result: string, code?: string) {
  const url = new URL("/settings/integrations", routeOrigin(request));
  url.searchParams.set("gmail", result);
  if (code) url.searchParams.set("gmail_error", code);
  return NextResponse.redirect(url, 303);
}

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams;
  let session: { id: string; token: string };
  try {
    session = await getApplicantSession();
  } catch {
    // Not signed in here (Google opened in another browser, or the session
    // ended): sign in, then come back with Google's code and state.
    const here = `${GMAIL_FINISH_PATH}${request.nextUrl.search}`;
    return NextResponse.redirect(new URL(withNext("/login", here), routeOrigin(request)), 303);
  }
  try {
    const res = await apiFetch(
      `/applicants/${pathSegment(session.id)}/gmail/oauth/complete`,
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
    if (!res.ok) return back(request, "error", gmailErrorCode(await extractErrorMessage(res)));
    return back(request, "connected");
  } catch {
    return back(request, "error", "failed");
  }
}
