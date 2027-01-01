"use server";

import { revalidatePath } from "next/cache";

import { jobCall } from "@/lib/applicant-call";
import { apiFetch, extractErrorMessage } from "@/lib/auth";
import { API_UNREACHABLE } from "@/lib/api-answer";
import type { JobReport } from "@/lib/duplicates";
import { isReportId as isId } from "@/lib/fill-reports";
import { getAccessToken } from "@/lib/session";

type Answer = { error: string | null };

const GONE = "That job is gone. Load the page again.";

export async function reportJob(jobId: string, report: JobReport): Promise<Answer> {
  const { error } = await jobCall<null>(jobId, "/duplicates", {
    method: "POST",
    body: JSON.stringify({
      reason: report.reason,
      job_ids: report.jobIds,
      keep_id: report.keepId,
      note: report.note,
    }),
  });
  return { error };
}

async function admin(path: string, body?: object): Promise<Answer> {
  const token = await getAccessToken();
  if (!token) return { error: "You're signed out. Sign in again to continue." };
  try {
    const response = await apiFetch(
      `/admin${path}`,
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
  return admin("/duplicates/merge", { keep, drop, report_id: reportId });
}

export async function dismissReport(id: string): Promise<Answer> {
  return isId(id) ? admin(`/duplicates/reports/${id}/dismiss`) : { error: GONE };
}

export async function restoreJob(id: string): Promise<Answer> {
  return isId(id) ? admin(`/duplicates/merges/${id}/restore`) : { error: GONE };
}

export async function closeJobs(ids: string[]): Promise<Answer> {
  return ids.every(isId) ? admin("/jobs/close", { job_ids: ids }) : { error: GONE };
}

export async function reopenJobs(ids: string[]): Promise<Answer> {
  return ids.every(isId) ? admin("/jobs/reopen", { job_ids: ids }) : { error: GONE };
}
