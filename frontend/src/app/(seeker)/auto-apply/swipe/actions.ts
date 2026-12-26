"use server";

import { apiGet } from "@/lib/api";
import { apiFetch, extractErrorMessage } from "@/lib/auth";
import { getApplicantSession } from "@/lib/session";

import { getJobListing, type JobListing } from "../../jobs/listings";

/**
 * The Swipe tab's reads and writes (./swipe-deck.tsx), through the routes
 * the phone apps use (backend/app/routers/auto_apply.py). Every export of a
 * "use server" file is a public POST endpoint: these take only a job id or
 * nothing, and the applicant is always the session's own.
 */

const UNREACHABLE = "Could not reach the server.";

/** The best matches not yet queued, applied or skipped, best first
 *  (GET .../auto-apply/matches). "empty" while the experience bank is
 *  empty (the API's 404); null when the API can't say. */
export async function getSwipeMatches(): Promise<JobListing[] | "empty" | null> {
  try {
    const { id, token } = await getApplicantSession();
    const res = await apiGet(`/applicants/${id}/auto-apply/matches?size=20`, token);
    if (res.status === 404) return "empty";
    if (!res.ok) return null;
    return (await res.json()) as JobListing[];
  } catch {
    return null;
  }
}

export async function swipeDescription(
  jobId: string,
): Promise<{ text: string | null; error: string | null }> {
  try {
    await getApplicantSession();
    const { job, error } = await getJobListing(jobId);
    return { text: job?.description ?? null, error };
  } catch {
    return { text: null, error: UNREACHABLE };
  }
}

async function write(path: string, method: "POST" | "DELETE", body?: unknown) {
  let session;
  try {
    session = await getApplicantSession();
  } catch {
    return { error: "You're signed out. Sign in again to continue." };
  }
  try {
    const res = await apiFetch(
      `/applicants/${session.id}/applications${path}`,
      { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) },
      session.token,
    );
    if (res.ok || (method === "DELETE" && res.status === 404)) return { error: null };
    return { error: await extractErrorMessage(res) };
  } catch {
    return { error: UNREACHABLE };
  }
}

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A right swipe: queues the job (POST .../applications). */
export async function swipeQueue(jobId: string): Promise<{ error: string | null }> {
  if (!ID.test(jobId)) return { error: "Unknown job." };
  return write("", "POST", { job_id: jobId });
}

/** Undo of a right swipe: takes it out of the queue again. */
export async function swipeUnqueue(jobId: string): Promise<{ error: string | null }> {
  if (!ID.test(jobId)) return { error: "Unknown job." };
  return write(`/${encodeURIComponent(jobId)}`, "DELETE");
}

/** A left swipe: skips the job, so it leaves the deck (POST .../pass). */
export async function swipePass(jobId: string): Promise<{ error: string | null }> {
  if (!ID.test(jobId)) return { error: "Unknown job." };
  return write(`/${encodeURIComponent(jobId)}/pass`, "POST");
}

/** Undo of a left swipe (DELETE .../pass). */
export async function swipeUnpass(jobId: string): Promise<{ error: string | null }> {
  if (!ID.test(jobId)) return { error: "Unknown job." };
  return write(`/${encodeURIComponent(jobId)}/pass`, "DELETE");
}
