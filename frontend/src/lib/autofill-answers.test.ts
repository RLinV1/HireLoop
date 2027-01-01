import assert from "node:assert/strict";
import { test } from "node:test";

import {
  changedAnswers,
  NO_ANSWERS,
  noneOfTheseApply,
  parseList,
  parsePay,
  toggleCommunity,
  screenerChoice,
  SOFTWARE_QUESTIONS,
  wantsSoftwareWork,
  SITE_QUESTIONS,
  upcomingTerms,
} from "./autofill-answers.ts";

test("None of these apply answers only the unanswered screeners", () => {
  const answers = { ...NO_ANSWERS, referred_at: ["Acme Robotics"], non_compete: "yes" as const };
  assert.deepEqual(noneOfTheseApply(answers), {
    relatives_at: [],
    relative_public_official: "no",
    prior_government_work: "no",
    pending_offers: [],
    involuntary_discharge: "no",
    outside_work: "no",
    criminal_record: "no",
  });
});

test("a screener list reads as yes, no or unanswered", () => {
  assert.equal(screenerChoice({ ...NO_ANSWERS }, "relatives_at"), null);
  assert.equal(screenerChoice({ ...NO_ANSWERS, relatives_at: [] }, "relatives_at"), "no");
  assert.equal(screenerChoice({ ...NO_ANSWERS, relatives_at: ["Globex"] }, "relatives_at"), "yes");
  assert.equal(screenerChoice({ ...NO_ANSWERS, non_compete: "no" }, "non_compete"), "no");
});

test("changed answers compare lists by value", () => {
  const base = { ...NO_ANSWERS, languages: ["English"], onsite_ok: "yes" as const };
  const draft = { ...base, languages: ["English"], onsite_ok: null };
  assert.deepEqual(changedAnswers(draft, base), { onsite_ok: null });
});

test("text messages start unanswered and None of These Apply leaves them so", () => {
  assert.equal(NO_ANSWERS.text_messages, null);
  for (const { key } of SITE_QUESTIONS.flatMap((s) => s.questions)) {
    assert.equal(NO_ANSWERS[key], null);
    assert.ok(!(key in noneOfTheseApply(NO_ANSWERS)));
  }
  assert.ok(!("text_messages" in noneOfTheseApply(NO_ANSWERS)));
});

test("only Workday's skills are on before the student picks, and showing that saves nothing", () => {
  const asked = SITE_QUESTIONS.flatMap((s) => s.questions);
  assert.deepEqual(
    asked.map((q) => [q.key, q.unset]),
    [
      ["workday_never_worked_here", null],
      ["workday_fill_skills", "yes"],
    ],
  );
  assert.deepEqual(changedAnswers({ ...NO_ANSWERS, postal_code: "00000" }, NO_ANSWERS), {
    postal_code: "00000",
  });
});

test("No is what makes HireLoop answer No to worked here before", () => {
  const asked = SITE_QUESTIONS.flatMap((s) => s.questions);
  const worked = asked.find((q) => q.key === "workday_never_worked_here");
  assert.equal(worked?.question, "Have you worked here before?");
  assert.deepEqual(worked?.labels, { yes: "No", no: "Ask Me Each Time" });
});

test("a typed list splits on commas and drops blanks and repeats", () => {
  assert.deepEqual(parseList(" Acme, , Globex,acme "), ["Acme", "Globex"]);
});

test("upcoming terms start at the next term", () => {
  assert.deepEqual(upcomingTerms(new Date(2026, 9, 26), 3), [
    "winter 2027",
    "spring 2027",
    "summer 2027",
  ]);
});

test("a community picked clears a decline, and a decline clears the rest", () => {
  assert.deepEqual(toggleCommunity(null, "parent"), ["parent"]);
  assert.deepEqual(toggleCommunity(["declined"], "parent"), ["parent"]);
  assert.deepEqual(toggleCommunity(["parent", "veteran"], "declined"), ["declined"]);
  // Unpicking the last one leaves the question unanswered, not "none of these".
  assert.equal(toggleCommunity(["parent"], "parent"), null);
});

test("pay is a positive figure under $1,000 an hour, typed with or without a dollar sign", () => {
  assert.equal(parsePay("32.50"), 32.5);
  assert.equal(parsePay(" $45 "), 45);
  assert.equal(parsePay(""), null);
  assert.equal(parsePay("lots"), undefined);
  assert.equal(parsePay("85000"), undefined);
  assert.equal(parsePay("0"), undefined);
});

test("software questions show for software roles only, and None of These Apply leaves them", () => {
  assert.ok(wantsSoftwareWork(["nurse", "software_engineer"], []));
  assert.ok(wantsSoftwareWork([], ["iOS Developer"]));
  assert.ok(wantsSoftwareWork([], ["Frontend Engineer"]));
  assert.ok(!wantsSoftwareWork([], []));
  assert.ok(!wantsSoftwareWork(["nurse", "civil_engineer"], ["Real Estate Manager"]));
  for (const { key } of SOFTWARE_QUESTIONS) {
    assert.equal(NO_ANSWERS[key], null);
    assert.ok(!(key in noneOfTheseApply(NO_ANSWERS)));
  }
});
