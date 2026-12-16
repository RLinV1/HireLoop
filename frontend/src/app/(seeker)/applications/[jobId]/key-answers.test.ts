import assert from "node:assert/strict";
import { test } from "node:test";

import { splitAnswers } from "./key-answers.ts";

const a = (question: string, answer: string | string[] = "x", ai = false) => ({
  question,
  answer,
  ai,
});

test("key information is picked out by question wording, once each", () => {
  const { key, rest } = splitAnswers([
    a("First Name*", "Sam"),
    a("Last name", "Seeker"),
    a("Email Address", "sam@example.com"),
    a("Phone", "555"),
    a("Current location (City, State)", "Stony Brook, NY"),
    a("LinkedIn Profile", "https://linkedin.com/in/sam"),
    a("GitHub URL", "https://github.com/sam"),
    a("Personal website or portfolio", "https://sam.dev"),
    a("Are you legally authorized to work in the United States?", "Yes"),
    a("Will you now or in the future require visa sponsorship?", "No"),
    a("Why do you want to work at Acme?", "Trains", true),
    a("Company name of your current employer", "Beta"),
    a("School name", "Stony Brook"),
  ]);
  assert.deepEqual(
    key.map((k) => k.group),
    [
      "Name",
      "Name",
      "Email",
      "Phone",
      "Location",
      "LinkedIn",
      "GitHub",
      "Website",
      "Work Authorization",
      "Work Authorization",
    ],
  );
  assert.deepEqual(
    rest.map((r) => r.question),
    ["Why do you want to work at Acme?", "Company name of your current employer", "School name"],
  );
  assert.equal(key.length + rest.length, 13);
});

test("nothing is lost or repeated when no answer is key information", () => {
  const all = [a("Why Acme?"), a("Tell us about a project")];
  assert.deepEqual(splitAnswers(all), { key: [], rest: all });
  assert.deepEqual(splitAnswers([]), { key: [], rest: [] });
});

test("a written answer stays under Answers, even when its question names a key word", () => {
  const essay = {
    question: "How would you improve our website?",
    answer: "x".repeat(300),
    ai: false,
  };
  const drafted = {
    question: "Tell us about a mobile app you built",
    answer: "A bus tracker.",
    ai: true,
  };
  assert.deepEqual(splitAnswers([essay, drafted]), { key: [], rest: [essay, drafted] });
});
