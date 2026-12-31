import { NextResponse } from "next/server";

import { readApplicationStages } from "@/app/(seeker)/auto-apply/applications";
import { getAccessToken } from "@/lib/session";

export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

export async function GET() {
  if (!(await getAccessToken())) {
    return NextResponse.json({ stages: null }, { status: 401, headers: HEADERS });
  }
  const stages = await readApplicationStages();
  if (!stages) {
    return NextResponse.json({ stages: null }, { status: 502, headers: HEADERS });
  }
  return NextResponse.json({ stages }, { headers: HEADERS });
}
