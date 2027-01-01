/**
 * Several openings of one job on one board as one card (#729). Some boards
 * list one job many times, one posting per opening or office (Kong's four
 * Account Development Representatives, Safelite's dozens). Each is a real
 * posting, so the API keeps them apart and still pages and counts them one by
 * one; it names every opening of the job on each of them (`openings`, newest
 * first, and `openings_total`: backend/app/queries/jobs/openings.py). The
 * list draws a card for the first opening it meets, with "4 Openings" to pick
 * another (./openings-button), and leaves the rest out, on the pages loaded
 * later too.
 *
 * Only the drawing changes: Load More's offset still counts postings, and an
 * opening that leaves the feed (saved, applied, not interested) leaves the
 * count, so the next one still on the feed becomes the card.
 *
 * Pure, for `node --test` (./openings.test.ts): relative `.ts` imports only.
 */

/** One opening, as GET /jobs names it. */
export type Opening = {
  id: string;
  apply_url: string;
  posted_at: string | null;
  /** The posting's number from its link ("R12345"), when it has a short one. */
  number?: string | null;
};

type Grouped = { id: string; openings?: Opening[] | null; openings_total?: number | null };

/** The job a listing is one opening of, or null for a job with one opening.
 *  Its first opening's id: every opening of a job names them in one order. */
export function openingsKey(job: Grouped): string | null {
  return (job.openings_total ?? 0) > 1 ? (job.openings?.[0]?.id ?? null) : null;
}

/** The jobs with one card each: the first opening of each job met, in order.
 *  `seen` carries the jobs already drawn from one call to the next, so a Load
 *  More page leaves out an opening the pages above it already show. */
export function oneCardEach<T extends Grouped>(jobs: T[], seen: Set<string> = new Set()): T[] {
  return jobs.filter((job) => {
    const key = openingsKey(job);
    if (key === null) return true;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** A card's openings to pick from, less those `gone` says have left the
 *  feed, and how many that leaves in all; null once one opening is left. */
export function openingsLeft(
  job: Grouped,
  gone: (id: string) => boolean,
): { list: Opening[]; total: number } | null {
  const named = job.openings ?? [];
  const list = named.filter((opening) => !gone(opening.id));
  const total = (job.openings_total ?? 0) - (named.length - list.length);
  return total > 1 ? { list, total } : null;
}
