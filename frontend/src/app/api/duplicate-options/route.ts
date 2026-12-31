import { NextResponse, type NextRequest } from "next/server";

import { jobCall } from "@/lib/applicant-call";
import type { DuplicateOption } from "@/lib/duplicates";

export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams;
  const { data, error, status } = await jobCall<DuplicateOption[]>(
    query.get("job") ?? "",
    `/duplicates?q=${encodeURIComponent((query.get("q") ?? "").slice(0, 200))}`,
  );
  return NextResponse.json(
    { jobs: data, error },
    { status: data ? 200 : (status ?? 502), headers: HEADERS },
  );
}
