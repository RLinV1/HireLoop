/** The sessionStorage keys of the Jobs page's stores (./feed-pages,
 *  ./shown-list) and onboarding's answers (onboarding/applicant/draft.ts). A new store adds its key here; `sessionStore` takes no
 *  other. */
export const JOB_SESSION_KEYS = [
  "workit:shown-list",
  "workit:stage-changes",
  "workit:hidden-companies",
  "workit:feed-pages",
  "workit:feed-snapshot",
  "workit:onboarding",
] as const;

export type JobSessionKey = (typeof JOB_SESSION_KEYS)[number];

/** Each store made in this page, emptied by `clearJobSession`. */
const resets = new Set<() => void>();

/**
 * One value kept for the tab's session: held in memory and mirrored to
 * sessionStorage, so it survives a reload, and read by components through
 * useSyncExternalStore. ./feed-pages (the feed's Load More pages) and
 * ./shown-list (the list the job page's rail draws) are both built on it,
 * so the two lists keep their records the same way.
 *
 * `read` returns the same object until the next `write`, as
 * useSyncExternalStore needs; it reads storage once, on first use, in the
 * browser only (call it from a client snapshot, never the server's).
 * sessionStorage can be off (a private window) or full: then the value
 * lives in memory for the visit and nothing breaks.
 *
 * EVERY STORE'S KEY IS IN JOB_SESSION_KEYS, so `clearJobSession` can drop
 * them all at sign-out. They hold one account's jobs: its match scores and
 * the stages it set. A sessionStorage key and a module's memory both outlive
 * Sign Out in the same tab (a soft navigation keeps the page's modules), so
 * without it the next account signed in there saw the last one's list.
 */
export function sessionStore<T>(key: JobSessionKey) {
  let value: T | null | undefined;
  const listeners = new Set<() => void>();

  resets.add(() => {
    value = null;
    for (const listener of listeners) listener();
  });

  return {
    read(): T | null {
      if (value === undefined) {
        try {
          value = JSON.parse(sessionStorage.getItem(key) ?? "null") as T | null;
        } catch {
          value = null;
        }
      }
      return value;
    },

    /** Replaces the value, or drops it with null, and tells every reader. */
    write(next: T | null) {
      value = next;
      try {
        if (next === null) sessionStorage.removeItem(key);
        else sessionStorage.setItem(key, JSON.stringify(next));
      } catch {
        /* storage off or full: kept in memory for this visit */
      }
      for (const listener of listeners) listener();
    },

    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

/**
 * Drops every jobs store, in memory and in sessionStorage, and tells their
 * readers. Sign Out, Delete Account and the login page call it beside
 * `clearLocalDrafts` (lib/local-drafts.ts), so the next account in this tab
 * starts with none of the last one's jobs. A key is removed even when no
 * store in this page has read it yet (a reload, then Sign Out from
 * Settings).
 */
export function clearJobSession() {
  for (const key of JOB_SESSION_KEYS) {
    try {
      sessionStorage.removeItem(key);
    } catch {
      /* storage off: only memory held them */
    }
  }
  for (const reset of resets) reset();
}
