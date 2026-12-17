"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { previewJob } = require("../src/content/job.js");

const WD = "https://initech.wd5.myworkdayjobs.com/en-US/careers/job/Remote/Data-Engineer_R123/apply/applyManually";

test("a Workday step name is never the job title; the address gives it", () => {
  for (const step of ["Create Account", "Sign In", "My Information", "My Experience", "Application Questions", "Voluntary Disclosures", "Review"]) {
    const job = previewJob(WD, step);
    assert.equal(job.title, "Data Engineer", step);
  }
});

test("a sign-in page that names the job only in its redirect still gets a title", () => {
  const url = "https://initech.wd5.myworkdayjobs.com/en-US/careers/login?redirect=%2Fen-US%2Fcareers%2Fjob%2FRemote%2FData-Engineer_R123%2Fapply";
  assert.equal(previewJob(url, "Sign In").title, "Data Engineer");
});

test("with no title in the address, a step name gives no title at all", () => {
  assert.equal(previewJob("https://initech.wd5.myworkdayjobs.com/en-US/careers/login", "Create Account").title, "");
});

test("an ordinary page keeps the title guessJob gives", () => {
  assert.equal(previewJob("https://boards.greenhouse.io/initech/jobs/1", "Backend Intern - Initech").title, "Backend Intern");
});
