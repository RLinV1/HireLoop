import type { BuiltResume } from "@/lib/built-resume-actions";
import type { ResumeItem } from "@/lib/resume-actions";

/**
 * The resume a queued job goes out with when the student picked none: the
 * run's own rule, `pick_resume` (backend/app/auto_apply/queries.py), worked
 * out from the two resume lists for display only (./(queue)/page.tsx). The
 * built resume tailored to the job posting, else the default built resume,
 * else the default upload with a stored file, else none.
 *
 * A list that failed to load is `null`, never an empty list (issue #282):
 * when the answer hangs on a list that didn't load, the pick is `unknown`,
 * so Up Next says the resumes didn't load rather than Choose Resume, while
 * the run still sends its own pick. A list that loaded still decides where
 * it can: a tailored or default built resume needs no upload list.
 */
export type RulePick =
  | { name: string; key: string; unknown: false }
  | { name: null; key: null; unknown: false }
  | { name: null; key: null; unknown: true };

type Built = Pick<BuiltResume, "id" | "name" | "job_posting_id" | "is_default">;
type Uploaded = Pick<ResumeItem, "id" | "original_filename" | "storage_path" | "is_default">;

const UNKNOWN: RulePick = { name: null, key: null, unknown: true };
const NONE: RulePick = { name: null, key: null, unknown: false };

export function ruleResume(
  jobId: string,
  built: readonly Built[] | null,
  uploaded: readonly Uploaded[] | null,
): RulePick {
  if (built == null) return UNKNOWN;
  const tailored = built.find((resume) => resume.job_posting_id === jobId);
  if (tailored) return { name: tailored.name, key: `built:${tailored.id}`, unknown: false };
  const defaultBuilt = built.find((resume) => resume.is_default);
  if (defaultBuilt) {
    return { name: defaultBuilt.name, key: `built:${defaultBuilt.id}`, unknown: false };
  }
  if (uploaded == null) return UNKNOWN;
  const defaultUpload = uploaded.find((resume) => resume.storage_path && resume.is_default);
  if (defaultUpload) {
    return {
      // An upload with no file name is still the one that goes out.
      name: defaultUpload.original_filename ?? "Uploaded Resume",
      key: `uploaded:${defaultUpload.id}`,
      unknown: false,
    };
  }
  return NONE;
}
