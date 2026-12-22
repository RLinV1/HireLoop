// The Jobs page's Date Posted choices (frontend jobs/filter-query.ts
// DATE_POSTED_OPTIONS), in days. The server lists only jobs from the last
// two weeks (backend queries/jobs/filters.py RECENT_DAYS), so no choice
// reaches further back, and picking none shows that whole window.

export const DATE_POSTED_OPTIONS: ReadonlyArray<readonly [number, string]> = [
  [1, "Past 24 Hours"],
  [3, "Past 3 Days"],
  [7, "Past Week"],
  [14, "Past 2 Weeks"],
];

/** A saved choice that is still one of the options, else none. */
export function validDatePosted(days: unknown): number | null {
  return typeof days === "number" && DATE_POSTED_OPTIONS.some(([d]) => d === days) ? days : null;
}
