"use server";

import { revalidatePath } from "next/cache";

import { jobCall } from "@/lib/applicant-call";
import { apiFetch, extractErrorMessage } from "@/lib/auth";
import { API_UNREACHABLE } from "@/lib/api-answer";
import type { DuplicateOption } from "@/lib/duplicates";
import { isReportId as isId } from "@/lib/fill-reports";
import { getAccessToken } from "@/lib/session";

type Answer = { error: string | null };

const GONE = "That job is gone. Load the page again.";

export async function findDuplicates(jobId: string, q: string) {
  return jobCall<DuplicateOption[]>(jobId, `/duplicates?q=${encodeURIComponent(String(q))}`);
}

export async function reportDuplicates(
  jobId: string,
  jobIds: string[],
  note: string,
): Promise<Answer> {
  const { error } = await jobCall<null>(jobId, "/duplicates", {
    method: "POST",
    body: JSON.stringify({ job_ids: jobIds, note }),
  });
  return { error };
}

async function admin(path: string, body?: object): Promise<Answer> {
  const token = await getAccessToken();
  if (!token) return { error: "You're signed out. Sign in again to continue." };
  try {
    const response = await apiFetch(
      `/admin/duplicates${path}`,
      { method: "POST", body: body && JSON.stringify(body) },
      token,
    );
    if (!response.ok) return { error: await extractErrorMessage(response) };
    revalidatePath("/admin");
    return { error: null };
  } catch {
    return { error: API_UNREACHABLE };
  }
}

export async function mergeJobs(
  keep: string,
  drop: string[],
  reportId: string | null = null,
): Promise<Answer> {
  return admin("/merge", { keep, drop, report_id: reportId });
}

export async function dismissReport(id: string): Promise<Answer> {
  return isId(id) ? admin(`/reports/${id}/dismiss`) : { error: GONE };
}

export async function restoreJob(id: string): Promise<Answer> {
  return isId(id) ? admin(`/merges/${id}/restore`) : { error: GONE };
}
