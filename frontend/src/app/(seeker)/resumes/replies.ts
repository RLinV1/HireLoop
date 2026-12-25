export const MIN_TO_COMPARE = 5;

export type ReplyRow = {
  kind: "resume" | "tailored" | "deleted" | "none";
  name: string | null;
  applications: number;
  replies: number;
  interviews: number;
};

export function tooEarly(applications: number): boolean {
  return applications < MIN_TO_COMPARE;
}

export function countText(count: number, applications: number): string {
  if (tooEarly(applications)) return String(count);
  return `${count} (${Math.round((count / applications) * 100)}%)`;
}

export function resumeLabel({ kind, name }: Pick<ReplyRow, "kind" | "name">): string {
  if (kind === "tailored") return "Tailored for a job";
  if (kind === "none") return "No resume recorded";
  return kind === "deleted" ? `${name} (deleted)` : (name ?? "Uploaded resume");
}
