import { NO_FILTERS, type FeedFilters } from "../../(seeker)/jobs/filter-query.ts";
import { sessionStore } from "../../(seeker)/jobs/session-store.ts";
import type { Page } from "./steps.ts";

export type Draft = { answers: FeedFilters; unsure: ReadonlySet<Page> };

type Kept = { answers: Partial<FeedFilters>; unsure: Page[] };

/** What the student picked so far, for this tab, so a reload keeps it. The
 *  work permission answers are left out: they never go in browser storage. */
export const onboardingDraft = sessionStore<Kept>("workit:onboarding");

export function draftOf(kept: Kept | null): Draft {
  return {
    answers: { ...NO_FILTERS, ...kept?.answers },
    unsure: new Set(kept?.unsure),
  };
}

export function changeDraft(change: Partial<FeedFilters>, leftOpen?: Page) {
  const { answers, unsure } = draftOf(onboardingDraft.read());
  onboardingDraft.write({
    answers: { ...answers, ...change },
    unsure: [...(leftOpen ? new Set(unsure).add(leftOpen) : unsure)],
  });
}
