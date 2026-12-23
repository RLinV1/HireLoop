import assert from "node:assert/strict";
import { test } from "node:test";

import {
  companiesHref,
  companyHref,
  companyKey,
  companyList,
  companyQuery,
  openJobs,
  readCompaniesQuery,
  websiteOf,
} from "./companies.ts";

test("the address is read within bounds, with defaults for anything else", () => {
  assert.deepEqual(readCompaniesQuery({}), { q: "", sort: "jobs", page: 1 });
  assert.deepEqual(readCompaniesQuery({ q: " acme ", sort: "name", page: "3" }), {
    q: "acme",
    sort: "name",
    page: 3,
  });
  assert.deepEqual(readCompaniesQuery({ sort: "salary", page: "-2" }), {
    q: "",
    sort: "jobs",
    page: 1,
  });
  assert.equal(readCompaniesQuery({ page: "1e9" }).page, 1);
  assert.equal(readCompaniesQuery({ q: "x".repeat(300) }).q.length, 100);
});

test("the address leaves out defaults and escapes the words", () => {
  assert.equal(companiesHref({ q: "", sort: "jobs", page: 1 }), "/companies");
  assert.equal(
    companiesHref({ q: "a&b", sort: "newest", page: 2 }),
    "/companies?q=a%26b&sort=newest&page=2",
  );
});

test("only a folded key is a company's key", () => {
  assert.equal(companyKey("acme2"), "acme2");
  for (const bad of ["", "Acme", "a/b", "..", "a".repeat(201), null, undefined]) {
    assert.equal(companyKey(bad), null);
  }
  assert.equal(companyHref("acme"), "/companies/acme");
});

test("a company's key rides on a job list's query", () => {
  assert.equal(companyQuery("", "acme"), "?company=acme");
  assert.equal(companyQuery("?role=data", "acme"), "?role=data&company=acme");
  assert.equal(companyQuery("?role=data", null), "?role=data");
  assert.equal(companyQuery("", "a&limit=1"), "");
});

test("a company's list is narrowed on its own page, without the key in the query", () => {
  assert.deepEqual(companyList("?role=data&company=acme"), {
    path: "/companies/acme",
    query: "?role=data",
  });
  assert.deepEqual(companyList("?company=acme"), { path: "/companies/acme", query: "" });
  assert.equal(companyList("?role=data"), null);
  assert.equal(companyList("?company=../x"), null);
});

test("the open job count reads as English", () => {
  assert.equal(openJobs(1), "1 open job");
  assert.equal(openJobs(1200), "1,200 open jobs");
});

test("a website is drawn from a bare domain alone, over https", () => {
  assert.equal(websiteOf("acme.com"), "https://acme.com/");
  for (const bad of [null, "", "acme.com/x", "user@acme.com", "javascript:alert(1)", "localhost"]) {
    assert.equal(websiteOf(bad), null);
  }
});
