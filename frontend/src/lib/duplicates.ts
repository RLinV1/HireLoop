export type DuplicateOption = {
  id: string;
  title: string;
  company: string;
  location: string | null;
};
export type DuplicateJob = DuplicateOption & {
  posted_at: string | null;
  apply_url: string;
  source: string | null;
  open: boolean;
  added_by_hand: boolean;
  merged: boolean;
  people: number;
};
export type ReportEntry = {
  id: string;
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

export function siteOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function deletedMessage(count: number): string {
  return count === 1
    ? "Deleted 1 duplicate. Everyone's application moved to the job you kept."
    : `Deleted ${count} duplicates. Everyone's applications moved to the job you kept.`;
}
