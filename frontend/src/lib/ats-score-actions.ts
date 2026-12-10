"use server";

import { applicantCall, type Result } from "@/lib/applicant-call";
import { listBuiltResumes } from "@/lib/built-resume-actions";
import { listResumes } from "@/lib/resume-actions";

import type { AtsScore, AtsScoreRequest, ScorableResume } from "./ats-score";

/** The ATS score of one resume against one posting
 *  (POST /applicants/{id}/ats-score, docs/ats_score.md). The body names its
 *  fields one by one: the API drops a key its schema lacks. */
export async function scoreResume(request: AtsScoreRequest): Promise<Result<AtsScore>> {
  const body = {
    built_resume_id: request.built_resume_id ?? null,
    resume_id: request.resume_id ?? null,
    job_posting_id: request.job_posting_id ?? null,
    title: request.title ?? null,
    description: request.description ?? null,
    refine: request.refine ?? false,
  };
  return applicantCall<AtsScore>("/ats-score", { method: "POST", body: JSON.stringify(body) });
}

/** Every resume the score can read, built and uploaded, in one action so
 *  the picker pays one round trip (frontend/CLAUDE.md, Server actions). */
export async function listScorableResumes(): Promise<Result<ScorableResume[]>> {
  const [built, uploaded] = await Promise.all([listBuiltResumes(), listResumes()]);
  if (built.error && uploaded.error)
    return { data: null, error: built.error, status: built.status };
  const resumes: ScorableResume[] = [
    ...(built.data ?? []).map((r) => ({
      kind: "built" as const,
      id: r.id,
      name: r.name,
      is_default: r.is_default,
    })),
    ...uploaded.resumes.map((r) => ({
      kind: "uploaded" as const,
      id: r.id,
      name: r.original_filename ?? "Uploaded Resume",
      is_default: r.is_default,
    })),
  ];
  return { data: resumes, error: null, status: 200 };
}
