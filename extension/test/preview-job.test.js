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

test("a page whose first heading is only the company's name is titled by its next one (IBM's Avature)", () => {
  const { JSDOM } = require("jsdom");
  const { pageJob } = require("../src/content/job.js");
  const page = (body, title = "IBM") => new JSDOM(`<title>${title}</title><meta property="og:site_name" content="IBM">${body}`, { url: "https://careers.ibm.com/en_US/careers/ApplicationMethods?jobId=1" }).window.document;
  const banner = '<h1>IBM</h1><h2 class="banner__text__title title">Entry Level Hardware Developer 2027 -Poughkeepsie</h2>';
  assert.deepEqual(pageJob(page(banner)), { company: "IBM", title: "Entry Level Hardware Developer 2027 -Poughkeepsie", system: null });
  assert.equal(pageJob(page("<h1>IBM</h1>", "Data Analyst - IBM")).title, "Data Analyst");
});

test("a Workday address's XMLNAME mark, put before a title that starts with a number, is not in the title", () => {
  const url = "https://initech.wd5.myworkdayjobs.com/en-US/campus/job/Buffalo-NY/XMLNAME-2027-Technology-Program_R92036/apply";
  assert.equal(previewJob(url, "Sign In").title, "2027 Technology Program");
});
