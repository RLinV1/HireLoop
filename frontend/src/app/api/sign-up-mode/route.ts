import { NextResponse } from "next/server";

import { apiFetch } from "@/lib/auth";

export const dynamic = "force-dynamic";

const KEEP_MS = 60_000;

let kept: { at: number; inviteOnly: boolean } | null = null;

async function inviteOnly(): Promise<boolean> {
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.inviteOnly;
  try {
    const response = await apiFetch("/waitlist", {
      method: "GET",
      signal: AbortSignal.timeout(2000),
    });
    if (response.ok) {
      const body = (await response.json()) as { invite_only?: boolean };
      kept = { at: Date.now(), inviteOnly: body.invite_only === true };
    }
  } catch {
    return kept?.inviteOnly ?? false;
  }
  return kept?.inviteOnly ?? false;
}

export async function GET() {
  return NextResponse.json(
    { invite_only: await inviteOnly() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
