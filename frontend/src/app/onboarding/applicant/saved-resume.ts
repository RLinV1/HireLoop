import type { BuiltResume } from "@/lib/built-resume-actions";
import type { ResumeItem } from "@/lib/resume-actions";
import type { TailorSource } from "@/lib/tailor-actions";

export type SavedResume = { name: string; made: TailorSource };

export function latestResume(
  uploads: Pick<ResumeItem, "id" | "original_filename" | "created_at">[],
  built: Pick<BuiltResume, "id" | "name" | "created_at" | "job_posting_id">[],
): SavedResume | null {
  const all = [
    ...uploads.map((r) => ({
      at: r.created_at,
      name: r.original_filename ?? "your resume",
      made: { uploaded_resume_id: r.id },
    })),
    ...built
      .filter((r) => !r.job_posting_id)
      .map((r) => ({ at: r.created_at, name: r.name, made: { built_resume_id: r.id } })),
  ];
  const [latest] = all.sort((a, b) => Date.parse(b.at ?? "") - Date.parse(a.at ?? ""));
  return latest ? { name: latest.name, made: latest.made } : null;
}
