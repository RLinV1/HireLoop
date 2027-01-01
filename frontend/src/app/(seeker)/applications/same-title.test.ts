import assert from "node:assert/strict";
import { test } from "node:test";

import { jobNumber, whatDiffers, type Titled } from "./same-title.ts";

const ASHBY = "https://jobs.ashbyhq.com/meow";

const job = (id: string, over: Partial<Titled> = {}): Titled => ({
  id,
  role: "Software Engineer",
  company: "Meow",
  location: "New York, NY",
  open: true,
  postedAt: "2026-12-28T14:08:36Z",
  applyUrl: `${ASHBY}/${id}-6f43-4e4e-ac89-54936b57dac8/application`,
  ...over,
});

test("one company's jobs with one title and day are told apart by job ID", () => {
  const apart = whatDiffers([job("d877b189"), job("277055dc")]);
  assert.equal(apart.get("d877b189"), "ID d877b189");
  assert.equal(apart.get("277055dc"), "ID 277055dc");
});

test("the posting day is enough when it differs", () => {
  const apart = whatDiffers([
    job("d877b189"),
    job("4f310bc4", { postedAt: "2026-12-21T09:00:00Z" }),
  ]);
  assert.equal(apart.get("d877b189"), "Posted Dec 28");
  assert.equal(apart.get("4f310bc4"), "Posted Dec 21");
});

test("the place comes first, and nothing more is said once it tells them apart", () => {
  const apart = whatDiffers([
    job("d877b189"),
    job("4f310bc4", { location: "Austin, TX", postedAt: "2026-12-21T09:00:00Z" }),
  ]);
  assert.equal(apart.get("d877b189"), "New York, NY");
  assert.equal(apart.get("4f310bc4"), "Austin, TX");
});

test("a closed posting says so, and the two still alike get their IDs", () => {
  const apart = whatDiffers([job("d877b189"), job("277055dc"), job("4f310bc4", { open: false })]);
  assert.equal(apart.get("d877b189"), "ID d877b189");
  assert.equal(apart.get("277055dc"), "ID 277055dc");
  assert.equal(apart.get("4f310bc4"), "Posting Closed · ID 4f310bc4");
});

test("a job that states no fact falls back to its ID", () => {
  const apart = whatDiffers([job("d877b189"), job("277055dc", { postedAt: null })]);
  assert.equal(apart.get("d877b189"), "Posted Dec 28");
  assert.equal(apart.get("277055dc"), "ID 277055dc");
});

test("case and spaces don't make two titles, and other jobs get no line", () => {
  const apart = whatDiffers([
    job("d877b189", { role: "Software  Engineer " }),
    job("277055dc", { role: "software engineer", company: "MEOW" }),
    job("aaaaaaaa", { role: "Software Engineer - December 2026 Graduates" }),
    job("bbbbbbbb", { company: "Acme" }),
  ]);
  assert.deepEqual([...apart.keys()].sort(), ["277055dc", "d877b189"]);
});

test("a link that names no job leaves no made-up ID", () => {
  const apart = whatDiffers([job("a", { applyUrl: "nope" }), job("b", { applyUrl: "nope" })]);
  assert.equal(apart.size, 0);
});

test("the job ID is read from each hiring system's link", () => {
  for (const [url, number] of [
    [`${ASHBY}/277055dc-d55f-4afd-93df-ac2b659fcec8/application?embed=true`, "277055dc"],
    ["https://boards.greenhouse.io/acme/jobs/7412345?utm_source=1103", "7412345"],
    ["https://acme.com/careers?gh_jid=7412345", "7412345"],
    ["https://acme.wd1.myworkdayjobs.com/en-US/ext/job/Austin/Engineer_R-0012345-1", "R-0012345"],
    ["https://jobright.ai/jobs/info/6b326e312b2cc6cccfe78a6d", null],
    ["not a link", null],
  ] as const) {
    assert.equal(jobNumber(url), number, url);
  }
});
