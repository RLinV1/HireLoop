/**
 * What one refill read of the Swipe deck (./swipe-deck.tsx) means. A read
 * taken while swipes were still saving can hold only cards already shown:
 * the server answers those jobs until their writes land. So "nothing new"
 * marks the deck done only when no write was on its way during the read;
 * otherwise the deck reads again once the writes land (Android does the
 * same since #297).
 */

/** The server's answer (./actions.ts `getSwipeMatches`): the matches, "empty"
 *  while the experience bank is empty, null when it can't say. */
export type Read<T> = T[] | "empty" | null;

export type Refill<T> = {
  /** Jobs not shown before, in the server's order. */
  fresh: T[];
  /** Nothing new and nothing saving: every match has been seen. */
  exhausted: boolean;
  /** The read failed: say so, and don't call the deck done. */
  failed: boolean;
  /** Nothing new, but writes were saving during the read and have all
   *  landed since: read again now. (Writes still saving read again when
   *  they land.) */
  again: boolean;
};

export function refillFrom<T extends { id: string }>(
  read: Read<T>,
  seen: ReadonlySet<string>,
  writingDuringRead: boolean,
  writingNow: boolean,
): Refill<T> {
  if (read === null) return { fresh: [], exhausted: false, failed: true, again: false };
  const fresh = Array.isArray(read) ? read.filter((job) => !seen.has(job.id)) : [];
  const unsure = writingDuringRead || writingNow;
  return {
    fresh,
    exhausted: !fresh.length && !unsure,
    failed: false,
    again: !fresh.length && unsure && !writingNow,
  };
}
