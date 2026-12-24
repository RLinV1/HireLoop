import assert from "node:assert/strict";
import { test } from "node:test";

import { NO_FILTERS } from "../../(seeker)/jobs/filter-query.ts";
import { clearJobSession } from "../../(seeker)/jobs/session-store.ts";
import { changeDraft, draftOf, onboardingDraft } from "./draft.ts";

const stored = new Map<string, string>();
Object.assign(globalThis, {
  sessionStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  },
});

test("answers and Not Sure Yet pages are kept in the tab, and sign-out drops them", () => {
  changeDraft({ roles: ["software_engineer"] });
  changeDraft({ workStyles: [] }, "Where");
  changeDraft({ jobTypes: ["full_time"] });

  const reloaded = draftOf(JSON.parse(stored.get("workit:onboarding")!));
  assert.deepEqual(reloaded.answers, {
    ...NO_FILTERS,
    roles: ["software_engineer"],
    jobTypes: ["full_time"],
  });
  assert.deepEqual([...reloaded.unsure], ["Where"]);

  clearJobSession();
  assert.equal(stored.size, 0);
  assert.deepEqual(draftOf(onboardingDraft.read()), { answers: NO_FILTERS, unsure: new Set() });
});
