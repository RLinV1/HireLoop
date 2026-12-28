import { applyWithResume } from "@/lib/sent-resume-actions";

import { markApplied } from "./actions";
import type { Source } from "./resume-picker";

export async function recordApplied(jobId: string, source: Source | null): Promise<string | null> {
  if (!source) return (await markApplied(jobId, null)).error;
  const kept = await applyWithResume(source, jobId);
  return kept.data ? (await markApplied(jobId, kept.data.id)).error : kept.error;
}
