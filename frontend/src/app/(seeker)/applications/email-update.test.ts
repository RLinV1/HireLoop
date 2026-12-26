import assert from "node:assert/strict";
import { test } from "node:test";

import { emailUpdates } from "./email-update.ts";
import type { Update } from "./tracked";

const update = (over: Partial<Update>): Update => ({
  id: "e1",
  kind: "rejection",
  title: "Your application to Acme",
  at: "2026-12-20T15:00:00Z",
  note: "We chose other candidates.",
  meetingUrl: null,
  source: "gmail",
  jobId: "j1",
  emailKind: "rejection",
  sender: "Acme <no-reply@greenhouse.io>",
  messageId: "m1",
  ...over,
});

const APPS = [{ id: "j1", role: "Engineer", company: "Acme", storedStage: "in_progress" as const }];

test("an update names its application, the move and the email it came from", () => {
  assert.deepEqual(emailUpdates([update({})], APPS), [
    {
      id: "e1",
      jobId: "j1",
      role: "Engineer",
      company: "Acme",
      stage: "Rejected",
      subject: "Your application to Acme",
      sender: "Acme <no-reply@greenhouse.io>",
      sentence: "We chose other candidates.",
      at: "2026-12-20T15:00:00Z",
      messageId: "m1",
    },
  ]);
  assert.equal(emailUpdates([update({ emailKind: "confirmation" })], APPS)[0].stage, "Applied");
});

test("an update the user already made by hand is left out", () => {
  const at = (storedStage: "rejected" | "applied") => [{ ...APPS[0], storedStage }];
  assert.deepEqual(emailUpdates([update({})], at("rejected")), []);
  assert.equal(emailUpdates([update({})], at("applied")).length, 1);
  assert.deepEqual(emailUpdates([update({ emailKind: "confirmation" })], at("applied")), []);
});

test("an update with no application, or of another kind, is left out", () => {
  assert.deepEqual(
    emailUpdates([update({ jobId: null }), update({ emailKind: "interview" })], APPS),
    [],
  );
});
