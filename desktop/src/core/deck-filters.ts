// The Jobs page's filter row as the Swipe deck takes it: Workplace, Job
// Type, Experience and Sponsors Visas (frontend jobs/filter-query.ts, the
// API's read_filters in backend/app/routers/jobs.py). The matches route
// takes the same query parameters as GET /jobs; each list means "any of".

export interface DeckFilters {
  workStyles: string[];
  jobTypes: string[];
  experience: string[];
  visa: boolean;
}

export const NO_FILTERS: DeckFilters = { workStyles: [], jobTypes: [], experience: [], visa: false };

export const WORKPLACE_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ["remote", "Remote"],
  ["hybrid", "Hybrid"],
  ["onsite", "On-Site"],
];

export const JOB_TYPE_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ["internship", "Internship"],
  ["full_time", "Full-Time"],
  ["part_time", "Part-Time"],
  ["contract", "Contract"],
];

export const EXPERIENCE_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ["new_grad", "Entry Level / New Grad"],
  ["experienced", "Experienced"],
];

/** Anything saved or sent that isn't one of the options is dropped. */
export function cleanFilters(raw: unknown): DeckFilters {
  const v = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const pick = (value: unknown, options: ReadonlyArray<readonly [string, string]>) =>
    Array.isArray(value) ? options.map(([key]) => key).filter((key) => value.includes(key)) : [];
  return {
    workStyles: pick(v.workStyles, WORKPLACE_OPTIONS),
    jobTypes: pick(v.jobTypes, JOB_TYPE_OPTIONS),
    experience: pick(v.experience, EXPERIENCE_OPTIONS),
    visa: v.visa === true,
  };
}

/** The query parameters, repeated for several: work_style=remote&work_style=hybrid. */
export function filterQuery(f: DeckFilters): Array<[string, string]> {
  return [
    ...f.workStyles.map((w): [string, string] => ["work_style", w]),
    ...f.jobTypes.map((t): [string, string] => ["job_type", t]),
    ...f.experience.map((e): [string, string] => ["experience", e]),
    ...(f.visa ? [["visa", "sponsors"] as [string, string]] : []),
  ];
}

/** How many filters are on, for the Filters button. */
export function filterCount(f: DeckFilters): number {
  return f.workStyles.length + f.jobTypes.length + f.experience.length + (f.visa ? 1 : 0);
}
