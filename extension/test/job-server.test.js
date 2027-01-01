"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { guessJob, titleFrom } = require("../src/content/job.js");
const { normalizeServer } = require("../src/shared/server.js");

test("company and title from job system addresses", () => {
  assert.deepEqual(guessJob({ url: "https://boards.greenhouse.io/initech/jobs/123", pageTitle: "Job Application for Backend Intern at Initech", ogTitle: "Backend Intern", heading: "Backend Intern" }),
    { company: "Initech", title: "Backend Intern", system: "Greenhouse" });
  assert.deepEqual(guessJob({ url: "https://jobs.lever.co/acme-corp/abc", pageTitle: "Acme Corp - Backend Intern" }),
    { company: "Acme Corp", title: "Backend Intern", system: "Lever" });
  assert.equal(guessJob({ url: "https://initech.wd5.myworkdayjobs.com/en-US/careers/job/x" }).company, "Initech");
  assert.equal(guessJob({ url: "https://jobs.ashbyhq.com/globex/123" }).company, "Globex");
  assert.equal(guessJob({ url: "https://initech.wd5.myworkdayjobs.com/en-US/careers/job/x", ogTitle: "Engineer (Identity &amp; Risk)" }).title, "Engineer (Identity & Risk)");
  assert.equal(guessJob({ url: "https://careers.initech.com/apply", siteName: "Initech Inc." }).company, "Initech Inc.");
  assert.equal(titleFrom("Apply - Backend Intern - Initech Careers", "Initech"), "Backend Intern");
});

test("server addresses: normalized, https away from home", () => {
  assert.deepEqual(normalizeServer("http://localhost:8000/"), {
    ok: true, base: "http://localhost:8000", origin: "http://localhost:8000", pattern: "http://localhost/*",
  });
  assert.equal(normalizeServer("localhost:8000").base, "http://localhost:8000");
  assert.equal(normalizeServer("api.example.com/api/").base, "https://api.example.com/api");
  assert.equal(normalizeServer("https://api.example.com").pattern, "https://api.example.com/*");
  assert.equal(normalizeServer("http://192.168.1.20:8000").ok, true);
  assert.equal(normalizeServer("http://api.example.com").ok, false);
  assert.equal(normalizeServer("http://nas:8000").base, "http://nas:8000");
  assert.equal(normalizeServer("nas:8000").pattern, "http://nas/*");
  for (const number of ["134744072", "0x08080808"]) assert.equal(normalizeServer(`http://${number}`).ok, false, `${number} is 8.8.8.8`);
  assert.equal(normalizeServer("ftp://x.test").ok, false);
  assert.equal(normalizeServer("https://user:pw@x.test").ok, false);
  assert.equal(normalizeServer("").ok, false);
});

test("the company comes from the page title's 'at ...' before the address, and never from an IP", () => {
  assert.deepEqual(guessJob({ url: "http://127.0.0.1:8080/apply", pageTitle: "Job Application for Backend Intern at Initech", ogTitle: "Backend Intern", heading: "Backend Intern" }),
    { company: "Initech", title: "Backend Intern", system: null });
  assert.equal(guessJob({ url: "https://careers.example-corp.com/apply/9", pageTitle: "Job Application for Analyst at Globex" }).company, "Globex");
  assert.equal(guessJob({ url: "http://192.168.1.20/form", pageTitle: "Apply" }).company, "");
  assert.equal(guessJob({ url: "http://localhost:3000/form", pageTitle: "Apply" }).company, "");
  assert.equal(guessJob({ url: "https://jobs.initech.com/1", pageTitle: "Apply" }).company, "Initech");
});

const { JSDOM } = require("jsdom");
const job = require("../src/content/job.js");

const PALANTIR = "Palantir Technologies - Backend Software Engineer - Application Development";
const PALANTIR_URL = "https://jobs.lever.co/palantir/ab7e3425-81d5-4705-a7b5-cd60c8a45cdb/apply";

test("a company's fuller name in the page title is not the job title", () => {
  const g = guessJob({ url: PALANTIR_URL, pageTitle: PALANTIR, ogTitle: PALANTIR });
  assert.equal(g.company, "Palantir");
  assert.notEqual(g.title, "Palantir Technologies");
  assert.equal(titleFrom("Backend Intern - Initech Inc.", "Initech"), "Backend Intern");
  assert.equal(titleFrom("Scale Engineer - Scale", "Scale"), "Scale Engineer");
  assert.equal(titleFrom("Scale Engineer", "Scale"), "Scale Engineer");
});

test("a job title keeps what follows its dash", () => {
  const full = "Software Engineer - December 2026 Graduates";
  for (const page of [full, `${full} @ Meow`, `${full} - Meow`, `Meow - ${full}`, `${full} | Meow`, `${full} at Meow`, `Meow | ${full} | Careers`]) {
    assert.equal(titleFrom(page, "Meow"), full, page);
  }
  assert.equal(titleFrom("Analyst \u2013 Risk - Globex", "Globex"), "Analyst \u2013 Risk");
  assert.equal(titleFrom("Backend Intern | New York | Initech", "Initech"), "Backend Intern");
  assert.equal(guessJob({ url: PALANTIR_URL, pageTitle: PALANTIR }).title, "Backend Software Engineer - Application Development");
});

test("Lever's own heading is found on the posting and the apply page", () => {
  const pages = [
    '<div class="posting-headline"><h2>Backend Software Engineer - Application Development</h2></div>',
    '<div class="section page-centered posting-header"><h2>Backend Software Engineer - Application Development</h2></div>',
  ];
  for (const html of pages) {
    const { document } = new JSDOM(`<body>${html}</body>`).window;
    const h = document.querySelector(job.HEADING);
    assert.equal(h.textContent, "Backend Software Engineer - Application Development");
    assert.equal(guessJob({ url: PALANTIR_URL, pageTitle: PALANTIR, ogTitle: PALANTIR, heading: h.textContent }).title,
      "Backend Software Engineer - Application Development");
  }
});
