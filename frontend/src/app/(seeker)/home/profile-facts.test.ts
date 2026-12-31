import assert from "node:assert/strict";
import { test } from "node:test";

import { background, workAuthorization } from "./profile-facts.ts";

const entry = (section: string, title: string, more = {}) => ({
  section,
  title,
  organization: null,
  degree: null,
  field_of_study: null,
  ...more,
});

test("the newest school, job and starred resume are named", () => {
  assert.deepEqual(
    background({
      entries: [
        entry("education", "Example University", { degree: "BS", field_of_study: "Math" }),
        entry("education", "Example High School"),
        entry("experience", "Engineer", { organization: "Acme" }),
        entry("experience", "Tutor", { organization: "Initech" }),
      ],
      skills: [{ name: "Python" }, { name: "Go" }],
      resumes: [
        { name: "Old.pdf", primary: false },
        { name: "New.pdf", primary: true },
      ],
    }),
    {
      education: "Example University · BS, Math",
      experience: "Engineer · Acme",
      skills: "Python, Go",
      resume: "New.pdf",
    },
  );
});

test("an empty bank names nothing", () => {
  assert.deepEqual(background({ entries: [], skills: [], resumes: [] }), {
    education: null,
    experience: null,
    skills: null,
    resume: null,
  });
});

test("one skill held twice is said once", () => {
  const skills = [{ name: "Python" }, { name: "python" }, { name: "Go" }];
  assert.equal(background({ entries: [], skills, resumes: [] }).skills, "Python, Go");
});

test("work authorization says the status, then sponsorship", () => {
  const answers = {
    work_authorized_us: "yes",
    needs_sponsorship: "no",
    work_authorization_status: "us_citizen",
  } as const;
  assert.equal(workAuthorization(answers), "U.S. Citizen · No Sponsorship Needed");
  assert.equal(
    workAuthorization({ ...answers, work_authorization_status: null }),
    "Authorized in the U.S. · No Sponsorship Needed",
  );
  assert.equal(
    workAuthorization({
      work_authorized_us: "no",
      needs_sponsorship: "yes",
      work_authorization_status: null,
    }),
    "Not Authorized in the U.S. · Needs Sponsorship",
  );
});

test("a half-answered question is not an answer", () => {
  assert.equal(
    workAuthorization({
      work_authorized_us: "yes",
      needs_sponsorship: null,
      work_authorization_status: "us_citizen",
    }),
    null,
  );
});
