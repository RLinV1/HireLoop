export const REPORT_REASONS = [
  { value: "duplicate", label: "Duplicate of Another Job" },
  { value: "closed", label: "No Longer Open" },
  { value: "broken_link", label: "Link Doesn't Work" },
  { value: "wrong_details", label: "Wrong Details" },
  { value: "scam", label: "Scam or Misleading" },
  { value: "other", label: "Something Else" },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]["value"];
export type JobReport = {
  reason: ReportReason;
  jobIds?: string[];
  keepId?: string;
  note: string;
};

export type DuplicateOption = {
  id: string;
  title: string;
  company: string;
  location: string | null;
  posted_at: string | null;
  apply_url: string;
};
export type DuplicateJob = DuplicateOption & {
  source: string | null;
  open: boolean;
  added_by_hand: boolean;
  merged: boolean;
  people: number;
};
export type ReportEntry = {
  id: string;
  reason: ReportReason;
  keep_id: string | null;
  note: string | null;
  full_name: string;
  email: string;
  created_at: string;
  jobs: DuplicateJob[];
};
export type MergeEntry = {
  id: string;
  kept: DuplicateJob;
  dropped: DuplicateJob;
  admin_email: string | null;
  created_at: string;
};

export const DUPLICATES_SHOWN = ["open", "deleted"] as const;
export type DuplicatesShown = (typeof DUPLICATES_SHOWN)[number];
export type DuplicatesPage = {
  reports: ReportEntry[];
  merges: MergeEntry[];
  counts: Record<DuplicatesShown, number>;
  page_size: number;
};

export const DUPLICATES_MAX = 10;
export const DUPLICATE_NOTE_MAX = 500;

export function bestToKeep(jobs: DuplicateJob[]): string | null {
  const left = jobs.filter((job) => !job.merged);
  const rank = (job: DuplicateJob) => [job.open, !job.added_by_hand, job.source === null];
  const best = left.toSorted((a, b) => {
    const [one, other] = [rank(a), rank(b)];
    const at = one.findIndex((value, i) => value !== other[i]);
    return at === -1 ? b.people - a.people : Number(other[at]) - Number(one[at]);
  })[0];
  return best?.id ?? null;
}

export function firstToKeep(report: Pick<ReportEntry, "jobs" | "keep_id">): string | null {
  const picked = report.jobs.find((job) => job.id === report.keep_id && !job.merged);
  return picked?.id ?? bestToKeep(report.jobs);
}

export function canReport({ reason, jobIds = [], note }: JobReport): boolean {
  if (reason === "duplicate") return jobIds.length > 0;
  return reason !== "other" || note.trim() !== "";
}

export function siteOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function keptMessage(count: number): string {
  const gone = count === 1 ? "The other copy is gone" : `The other ${count} copies are gone`;
  return `Kept the job you picked. ${gone}, and everyone's applications moved to it.`;
}
