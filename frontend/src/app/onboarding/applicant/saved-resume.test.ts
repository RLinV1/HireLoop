import assert from "node:assert/strict";
import { test } from "node:test";

import { latestResume } from "./saved-resume.ts";

const upload = { id: "u1", original_filename: "maya.pdf", created_at: "2026-12-01T10:00:00Z" };
const copy = {
  id: "b1",
  name: "maya (Copy)",
  job_posting_id: null,
  created_at: "2026-12-01T10:00:05Z",
};

test("an account with no resume is asked for one", () => {
  assert.equal(latestResume([], []), null);
});

test("the newest of the uploads and built resumes is the saved one", () => {
  assert.deepEqual(latestResume([upload], [copy]), {
    name: "maya (Copy)",
    made: { built_resume_id: "b1" },
  });
  const replaced = { ...upload, id: "u2", created_at: "2026-12-02T10:00:00Z" };
  assert.deepEqual(latestResume([upload, replaced], [copy]), {
    name: "maya.pdf",
    made: { uploaded_resume_id: "u2" },
  });
});

test("a resume tailored to one job is not offered, and an unnamed upload still counts", () => {
  const tailored = { ...copy, id: "b2", job_posting_id: "j1", created_at: "2026-12-03T10:00:00Z" };
  assert.deepEqual(latestResume([{ ...upload, original_filename: null }], [tailored]), {
    name: "your resume",
    made: { uploaded_resume_id: "u1" },
  });
});
