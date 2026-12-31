import assert from "node:assert/strict";
import { test } from "node:test";

import { eventsOf, type Application } from "../tracker.ts";
import { nextAnswer, offersOf } from "./offers.ts";

const NOW = new Date("2026-12-30T20:00:00Z");

const app = (
  id: string,
  answer_by: string | null,
  over: Partial<Application> = {},
): Application => ({
  id,
  role: "Engineer",
  company: id,
  logoUrl: null,
  stage: "offer",
  storedStage: "offer",
  match: null,
  savedOn: "2026-12-01T00:00:00Z",
  appliedOn: "2026-12-02T00:00:00Z",
  events: [],
  offer: { answer_by },
  ...over,
});

test("offers come soonest answer first, and other stages are left out", () => {
  const apps = [
    app("none", null),
    app("late", "2027-02-01"),
    app("soon", "2027-01-05"),
    app("rejected", "2027-01-01", { stage: "rejected", storedStage: "rejected" }),
  ];
  assert.deepEqual(
    offersOf(apps).map(({ id }) => id),
    ["soon", "late", "none"],
  );
  assert.equal(nextAnswer(apps, NOW)?.app.id, "soon");
});

test("a day that has passed is not the next answer, and today still is", () => {
  assert.equal(
    nextAnswer([app("past", "2026-12-20"), app("next", "2027-01-05")], NOW)?.app.id,
    "next",
  );
  assert.equal(nextAnswer([app("today", "2026-12-30")], NOW)?.by, "2026-12-30");
  assert.equal(nextAnswer([app("past", "2026-12-20")], NOW), null);
});

test("the answer-by date is on the calendar only while it is an offer", () => {
  const kinds = (a: Application) => eventsOf(a).map(({ kind }) => kind);
  assert.deepEqual(kinds(app("a", "2027-01-05")), ["applied", "answer-by"]);
  assert.deepEqual(kinds(app("a", "2027-01-05", { stage: "rejected" })), ["applied"]);
});
