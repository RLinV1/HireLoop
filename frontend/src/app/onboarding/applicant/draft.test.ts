import assert from "node:assert/strict";
import { test } from "node:test";

import { NO_FILTERS } from "../../(seeker)/jobs/filter-query.ts";
import { clearJobSession } from "../../(seeker)/jobs/session-store.ts";
import { changeDraft, changeUpload, draftOf, onboardingDraft } from "./draft.ts";

const stored = new Map<string, string>();
Object.assign(globalThis, {
  sessionStorage: {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => void stored.set(key, value),
    removeItem: (key: string) => void stored.delete(key),
  },
});

test("answers and Not Sure Yet pages are kept in the tab, and sign-out drops them", () => {
  changeDraft("maya", { roles: ["software_engineer"] });
  changeDraft("maya", { workStyles: [] }, "Where");
  changeDraft("maya", { jobTypes: ["full_time"] });

  const reloaded = draftOf("maya", JSON.parse(stored.get("workit:onboarding")!));
  assert.deepEqual(reloaded.answers, {
    ...NO_FILTERS,
    roles: ["software_engineer"],
    jobTypes: ["full_time"],
  });
  assert.deepEqual([...reloaded.unsure], ["Where"]);

  assert.deepEqual(draftOf("someone-else", onboardingDraft.read()).answers, NO_FILTERS);

  clearJobSession();
  assert.equal(stored.size, 0);
  assert.deepEqual(draftOf("maya", onboardingDraft.read()), {
    answers: NO_FILTERS,
    unsure: new Set(),
    upload: false,
  });
});

test("Yes, I have one is kept with the answers, per account, and an older draft has none", () => {
  changeDraft("maya", { roles: ["software_engineer"] });
  changeUpload("maya", true);
  changeDraft("maya", { jobTypes: ["full_time"] });
  assert.equal(draftOf("maya", onboardingDraft.read()).upload, true);
  assert.deepEqual(draftOf("maya", onboardingDraft.read()).answers.roles, ["software_engineer"]);
  assert.equal(draftOf("someone-else", onboardingDraft.read()).upload, false);
  assert.equal(draftOf("maya", { account: "maya", answers: {}, unsure: [] }).upload, false);

  changeUpload("maya", false);
  assert.equal(draftOf("maya", onboardingDraft.read()).upload, false);
});
