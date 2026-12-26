import assert from "node:assert/strict";
import { test } from "node:test";

import { followUpNote, quietApplications } from "./follow-up.ts";

const NOW = new Date("2026-12-25T12:00:00Z");
const ago = (days: number) => new Date(NOW.getTime() - days * 86_400_000).toISOString();
const app = (id: string, days: number, more = {}) => ({
  id,
  role: "Data Engineer",
  company: "Acme",
  storedStage: "applied" as const,
  appliedOn: ago(days),
  followUpDismissed: false,
  events: [],
  ...more,
});
const ids = (apps: ReturnType<typeof app>[], days = 14) =>
  quietApplications(apps, days, NOW).map(({ id }) => id);

test("an application is quiet from the chosen number of days, the longest wait first", () => {
  assert.deepEqual(ids([app("a", 13), app("b", 14), app("c", 30)]), ["c", "b"]);
  assert.deepEqual(ids([app("a", 13), app("b", 14)], 7), ["b", "a"]);
});

test("0 days turns the suggestions off", () => {
  assert.deepEqual(ids([app("a", 30)], 0), []);
});

test("one from over 90 days ago is too old to follow up on", () => {
  assert.deepEqual(ids([app("a", 90), app("b", 91)]), ["a"]);
});

test("a dismissed one, one past Applied and one never sent are left out", () => {
  assert.deepEqual(
    ids([
      app("a", 20, { followUpDismissed: true }),
      app("b", 20, { storedStage: "interviewing" }),
      app("c", 20, { storedStage: "saved", appliedOn: null }),
    ]),
    [],
  );
});

test("an event added or dated after applying is news, an older one is not", () => {
  const event = (receivedAt: string, at: string) => ({
    events: [{ kind: "follow-up" as const, title: "Follow-Up", receivedAt, at }],
  });
  assert.deepEqual(
    ids([
      app("added", 20, event(ago(2), ago(30))),
      app("coming", 20, event(ago(25), "2027-01-02")),
      app("before", 20, event(ago(25), ago(24))),
    ]),
    ["before"],
  );
});

test("an automatic confirmation email is not news", () => {
  const events = [
    {
      kind: "follow-up" as const,
      emailKind: "confirmation" as const,
      title: "Application received",
      at: ago(19),
    },
  ];
  assert.deepEqual(ids([app("a", 20, { events })]), ["a"]);
});

test("the note names the job, the day and the sender, and nothing else", () => {
  const note = followUpNote({ role: "Data Engineer", company: "Acme" }, "December 1", "Sam Lee");
  assert.match(note, /applied for the Data Engineer role at Acme on December 1,/);
  assert.match(note, /Sam Lee$/);
});
