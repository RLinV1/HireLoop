import type { NextRequest } from "next/server";

import { finishGoogle } from "@/lib/google-finish";
import { CALENDAR_FINISH_PATH } from "@/lib/sign-in-next";

export const dynamic = "force-dynamic";

export function GET(request: NextRequest) {
  return finishGoogle(request, "calendar", CALENDAR_FINISH_PATH);
}
