/**
 * The ATS score's shapes and the pure rules the panel draws by
 * (components/ats-score/ats-score-panel.tsx). The API's shapes are
 * backend/app/schemas/ats_score.py; change both together.
 */

export type AtsScoreRequest = {
  built_resume_id?: string | null;
  resume_id?: string | null;
  job_posting_id?: string | null;
  title?: string | null;
  description?: string | null;
  refine?: boolean;
};

export type AtsCheck = {
  id: "keywords" | "title" | "sections" | "parsing" | "impact";
  label: string;
  points: number;
  max: number;
  detail: string;
};

export type AtsKeyword = { keyword: string; kind: "required" | "preferred"; found: boolean };

export type AtsSuggestion = {
  priority: "high" | "medium" | "low";
  text: string;
  by: "rules" | "model";
};

export type AtsScore = {
  score: number;
  resume_kind: "built" | "uploaded";
  resume_id: string;
  resume_name: string;
  job_posting_id: string | null;
  job_title: string;
  checks: AtsCheck[];
  keywords: AtsKeyword[];
  keywords_from: "model" | "rules";
  suggestions: AtsSuggestion[];
  refined: boolean;
  refine_note: string | null;
};

export type ScorableResume = {
  kind: "built" | "uploaded";
  id: string;
  name: string;
  is_default: boolean;
};

/** How a score reads: 80 and up is strong, 60 to 79 fair, under 60 weak. */
export function scoreBand(score: number): {
  label: string;
  tone: "positive" | "warning" | "danger";
} {
  if (score >= 80) return { label: "Strong Match", tone: "positive" };
  if (score >= 60) return { label: "Fair Match", tone: "warning" };
  return { label: "Weak Match", tone: "danger" };
}

/** A resume's value in the picker: "built:<id>" or "uploaded:<id>". */
export function resumeKey(resume: { kind: "built" | "uploaded"; id: string }): string {
  return `${resume.kind}:${resume.id}`;
}

/** The request fields for a picker value; none for "" (the default resume). */
export function resumeFields(key: string): Pick<AtsScoreRequest, "built_resume_id" | "resume_id"> {
  const [kind, id] = key.split(":");
  if (!id) return {};
  return kind === "built" ? { built_resume_id: id } : { resume_id: id };
}

/** Suggestions with the high ones first, the model's after the rules' at
 *  the same priority. */
export function orderedSuggestions(suggestions: AtsSuggestion[]): AtsSuggestion[] {
  const rank = { high: 0, medium: 1, low: 2 };
  return [...suggestions].sort(
    (a, b) =>
      rank[a.priority] - rank[b.priority] || Number(a.by === "model") - Number(b.by === "model"),
  );
}
