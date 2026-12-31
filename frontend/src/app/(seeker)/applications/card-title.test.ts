import assert from "node:assert/strict";
import { test } from "node:test";

import { splitTitle } from "./card-title.ts";

test("a long title that ends in parentheses splits before them", () => {
  assert.deepEqual(
    splitTitle(
      "2027 Technology Development Program - Software Engineering (Consumer & Marketing Application Development)",
    ),
    [
      "2027 Technology Development Program - Software Engineering",
      "(Consumer & Marketing Application Development)",
    ],
  );
});

test("only the last parentheses split off, nested ones whole", () => {
  assert.deepEqual(splitTitle("Software Engineer (New Grad), Platform (Remote)"), [
    "Software Engineer (New Grad), Platform",
    "(Remote)",
  ]);
  assert.deepEqual(splitTitle("Software Engineering Intern (Payments (Fraud)) "), [
    "Software Engineering Intern",
    "(Payments (Fraud))",
  ]);
});

test("a short title, or one with no parentheses at its end, stays whole", () => {
  for (const title of [
    "Engineer (Remote)",
    "Senior Software Engineer, Developer Productivity",
    "Software Engineer (New Grad), Developer Platform",
    "(Consumer & Marketing Application Development)",
    "Software Engineering Intern (Consumer & Marketing",
  ]) {
    assert.equal(splitTitle(title), null);
  }
});
