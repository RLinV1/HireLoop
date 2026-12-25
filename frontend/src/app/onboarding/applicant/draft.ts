import { NO_FILTERS, type FeedFilters } from "../../(seeker)/jobs/filter-query.ts";
import { sessionStore } from "../../(seeker)/jobs/session-store.ts";
import type { Page } from "./steps.ts";

export type Draft = { answers: FeedFilters; unsure: ReadonlySet<Page>; upload: boolean };

type Kept = { account: string; answers: Partial<FeedFilters>; unsure: Page[]; upload?: boolean };

/** What the student picked so far, for this tab, so a reload keeps it,
 *  and only for the account that picked it. The work permission answers are left out: they never go in browser storage. */
export const onboardingDraft = sessionStore<Kept>("workit:onboarding");

export function draftOf(account: string, kept: Kept | null): Draft {
  const own = kept?.account === account ? kept : null;
  return {
    answers: { ...NO_FILTERS, ...own?.answers },
    unsure: new Set(own?.unsure),
    upload: own?.upload === true,
  };
}

export function changeDraft(account: string, change: Partial<FeedFilters>, leftOpen?: Page) {
  const { answers, unsure, upload } = draftOf(account, onboardingDraft.read());
  onboardingDraft.write({
    account,
    answers: { ...answers, ...change },
    unsure: [...(leftOpen ? new Set(unsure).add(leftOpen) : unsure)],
    upload,
  });
}

export function changeUpload(account: string, upload: boolean) {
  const { answers, unsure } = draftOf(account, onboardingDraft.read());
  onboardingDraft.write({ account, answers, unsure: [...unsure], upload });
}
