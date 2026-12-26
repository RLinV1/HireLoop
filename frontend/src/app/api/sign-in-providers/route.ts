import { NextResponse } from "next/server";

import { signInProviders } from "@/lib/sign-in-providers-server";

/**
 * GET /api/sign-in-providers: which of the Google, LinkedIn and GitHub buttons can
 * work, for the static marketing pages (`(landing)/provider-gate.tsx`), which
 * cannot ask on the server. Two booleans, nothing else.
 */
export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await signInProviders(), {
    headers: { "Cache-Control": "no-store" },
  });
}
