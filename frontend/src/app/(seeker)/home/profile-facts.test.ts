import assert from "node:assert/strict";
import { test } from "node:test";

import { background } from "./profile-facts.ts";

const entry = (section: string, title: string, more = {}) => ({
  section,
  title,
  organization: null,
  degree: null,
  field_of_study: null,
  ...more,
});

test("the newest school and job are named", () => {
  assert.deepEqual(
    background({
      entries: [
        entry("education", "Example University", { degree: "BS", field_of_study: "Math" }),
        entry("education", "Example High School"),
        entry("experience", "Engineer", { organization: "Acme" }),
        entry("experience", "Tutor", { organization: "Initech" }),
      ],
    }),
    {
      education: "Example University · BS, Math",
      experience: "Engineer · Acme",
    },
  );
});

test("an empty bank names nothing", () => {
  assert.deepEqual(background({ entries: [] }), {
    education: null,
    experience: null,
  });
});
