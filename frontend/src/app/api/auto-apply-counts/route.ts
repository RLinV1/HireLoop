import { NextResponse } from "next/server";

import { apiGet } from "@/lib/api";
import { getAccessToken, getApplicantSession } from "@/lib/session";

import { SIGNED_OUT, countsAnswer, type CountsAnswer } from "./answer";

/**
 * GET /api/auto-apply-counts: how many jobs wait in the signed-in seeker's
 * Auto Apply queue and how many need them, for the desktop app's tray
 * (desktop/CLAUDE.md). It reads with this browser's own session cookie, so
 * the app holds no token. 401 is signed out (no session, or the API refused
 * its token). Never cached: the answer is one person's.
 */
export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

function answer({ status, body }: CountsAnswer) {
  return NextResponse.json(body, { status, headers: HEADERS });
}

export async function GET() {
  if (!(await getAccessToken())) return answer(SIGNED_OUT);
  let session: { id: string; token: string };
  try {
    session = await getApplicantSession();
  } catch {
    // The cookie's token didn't verify, or Supabase couldn't say which:
    // a failed look, not a sign-out, so a Supabase outage never signs the
    // tray out.
    return answer(countsAnswer(null, null));
  }
  try {
    const res = await apiGet(
      `/applicants/${encodeURIComponent(session.id)}/applications?stage=queued&stage=needs_you`,
      session.token,
    );
    return answer(countsAnswer(res.status, res.ok ? await res.json().catch(() => null) : null));
  } catch {
    return answer(countsAnswer(null, null));
  }
}
