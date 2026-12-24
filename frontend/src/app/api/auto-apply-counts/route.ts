import { NextResponse } from "next/server";

import { getApplications } from "@/app/(seeker)/auto-apply/applications";
import { getAccessToken } from "@/lib/session";

export const dynamic = "force-dynamic";

const NO_STORE = { headers: { "Cache-Control": "no-store" } };

export async function GET() {
  if (!(await getAccessToken())) {
    return NextResponse.json({ error: "Signed out." }, { status: 401, ...NO_STORE });
  }
  const { applications, error } = await getApplications(["queued", "needs_you"] as const);
  if (!applications) return NextResponse.json({ error }, { status: 502, ...NO_STORE });
  const needsYou = applications.filter((a) => a.stage === "needs_you").length;
  return NextResponse.json(
    { queued: applications.length - needsYou, needs_you: needsYou },
    NO_STORE,
  );
}
