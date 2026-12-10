"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { guessJob, titleFrom } = require("../src/content/job.js");
const { normalizeServer } = require("../src/shared/server.js");

test("company and title from job system addresses", () => {
  assert.deepEqual(guessJob({ url: "https://boards.greenhouse.io/initech/jobs/123", pageTitle: "Job Application for Backend Intern at Initech", heading: "Backend Intern" }),
    { company: "Initech", title: "Backend Intern", system: "Greenhouse" });
  assert.deepEqual(guessJob({ url: "https://jobs.lever.co/acme-corp/abc", pageTitle: "Acme Corp - Backend Intern" }),
    { company: "Acme Corp", title: "Backend Intern", system: "Lever" });
  assert.equal(guessJob({ url: "https://initech.wd5.myworkdayjobs.com/en-US/careers/job/x" }).company, "Initech");
  assert.equal(guessJob({ url: "https://jobs.ashbyhq.com/globex/123" }).company, "Globex");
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
  assert.equal(normalizeServer("ftp://x.test").ok, false);
  assert.equal(normalizeServer("https://user:pw@x.test").ok, false);
  assert.equal(normalizeServer("").ok, false);
});
