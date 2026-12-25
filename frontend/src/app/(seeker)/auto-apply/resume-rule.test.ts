import assert from "node:assert/strict";
import { test } from "node:test";

import { ruleResume } from "./resume-rule.ts";

const built = (id: string, extra: { job_posting_id?: string; is_default?: boolean } = {}) => ({
  id,
  name: `Built ${id}`,
  job_posting_id: extra.job_posting_id ?? null,
  is_default: extra.is_default ?? false,
});
const upload = (id: string, extra: { is_default?: boolean; storage_path?: string } = {}) => ({
  id,
  original_filename: `${id}.pdf`,
  storage_path: extra.storage_path ?? `resumes/${id}.pdf`,
  is_default: extra.is_default ?? false,
});

test("the tailored resume wins, then the default built, then the default upload", () => {
  const lists = [built("b1", { is_default: true }), built("b2", { job_posting_id: "job-1" })];
  assert.deepEqual(ruleResume("job-1", lists, []), {
    name: "Built b2",
    key: "built:b2",
    unknown: false,
  });
  assert.deepEqual(ruleResume("job-2", lists, []), {
    name: "Built b1",
    key: "built:b1",
    unknown: false,
  });
  assert.deepEqual(ruleResume("job-2", [built("b3")], [upload("u1", { is_default: true })]), {
    name: "u1.pdf",
    key: "uploaded:u1",
    unknown: false,
  });
});

test("loaded lists with no pick say none, which is Choose Resume", () => {
  assert.deepEqual(ruleResume("job-1", [], []), { name: null, key: null, unknown: false });
  // A default upload with no stored file is not sent (pick_resume).
  const noFile = upload("u1", { is_default: true, storage_path: "" });
  assert.deepEqual(ruleResume("job-1", [built("b1")], [noFile]), {
    name: null,
    key: null,
    unknown: false,
  });
});

test("a failed built list is unknown, never empty (issue #282)", () => {
  assert.deepEqual(ruleResume("job-1", null, [upload("u1", { is_default: true })]), {
    name: null,
    key: null,
    unknown: true,
  });
  assert.equal(ruleResume("job-1", null, null).unknown, true);
});

test("a failed upload list is unknown only when the answer needs it", () => {
  assert.equal(ruleResume("job-1", [built("b1")], null).unknown, true);
  assert.equal(ruleResume("job-1", [], null).unknown, true);
  // The built list already decides: a tailored or default built resume goes out.
  assert.deepEqual(ruleResume("job-1", [built("b2", { job_posting_id: "job-1" })], null), {
    name: "Built b2",
    key: "built:b2",
    unknown: false,
  });
  assert.equal(ruleResume("job-9", [built("b1", { is_default: true })], null).key, "built:b1");
});

test("a default upload with no file name still shows as the resume that goes out", () => {
  const nameless = { ...upload("u1", { is_default: true }), original_filename: null };
  assert.deepEqual(ruleResume("job-1", [], [nameless]), {
    name: "Uploaded Resume",
    key: "uploaded:u1",
    unknown: false,
  });
});
