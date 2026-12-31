import { NextResponse } from "next/server";

import { latestExtension } from "@/lib/update-check";

export const dynamic = "force-dynamic";

export async function GET() {
  const { version } = await latestExtension();
  return NextResponse.json({ version }, { headers: { "Cache-Control": "no-store" } });
}
