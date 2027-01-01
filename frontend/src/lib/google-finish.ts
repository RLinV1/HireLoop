import "server-only";

import { NextResponse, type NextRequest } from "next/server";

import { apiFetch, extractErrorMessage } from "@/lib/auth";
import { gmailErrorCode } from "@/lib/gmail-connect-errors";
import { pathSegment } from "@/lib/path-segment";
import { routeOrigin } from "@/lib/route-origin";
import { getApplicantSession } from "@/lib/session";
import { withNext } from "@/lib/sign-in-next";

function back(request: NextRequest, app: string, result: string, code?: string) {
  const url = new URL("/settings/integrations", routeOrigin(request));
  url.searchParams.set(app, result);
  if (code) url.searchParams.set(`${app}_error`, code);
  return NextResponse.redirect(url, 303);
}

export async function finishGoogle(request: NextRequest, app: "gmail" | "calendar", path: string) {
  const q = request.nextUrl.searchParams;
  let session: { id: string; token: string };
  try {
    session = await getApplicantSession();
  } catch {
    // Not signed in here (Google opened in another browser, or the session
    // ended): sign in, then come back with Google's code and state.
    const here = `${path}${request.nextUrl.search}`;
    return NextResponse.redirect(new URL(withNext("/login", here), routeOrigin(request)), 303);
  }
  try {
    const res = await apiFetch(
      `/applicants/${pathSegment(session.id)}/${app}/oauth/complete`,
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
    if (!res.ok) return back(request, app, "error", gmailErrorCode(await extractErrorMessage(res)));
    return back(request, app, "connected");
  } catch {
    return back(request, app, "error", "failed");
  }
}
