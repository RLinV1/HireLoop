"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const { pageRequest, summary } = require("../src/shared/ats.js");

test("a page becomes a title and its text, trimmed and capped", () => {
  const body = pageRequest({ title: "  Data Engineer ", text: "Python   and SQL\n\n\n\nDocker" + "x".repeat(40000) });
  assert.equal(body.title, "Data Engineer");
  assert.ok(body.description.startsWith("Python and SQL\n\nDocker"));
  assert.equal(body.description.length, 30000);
  assert.equal(pageRequest({ title: "", text: "" }).title, "This job");
});

test("the summary puts required missing keywords and urgent tips first", () => {
  const s = summary({
    score: 64,
    resume_name: "Base Resume",
    keywords: [
      { keyword: "Kubernetes", kind: "preferred", found: false },
      { keyword: "Python", kind: "required", found: true },
      { keyword: "Docker", kind: "required", found: false },
    ],
    suggestions: [
      { priority: "low", text: "numbers" },
      { priority: "high", text: "docker" },
      { priority: "medium", text: "title" },
      { priority: "high", text: "email" },
    ],
  });
  assert.equal(s.band, "Fair match");
  assert.deepEqual(s.missing, ["Docker", "Kubernetes"]);
  assert.deepEqual(s.tips, ["docker", "email", "title"]);
  assert.equal(`${s.found} of ${s.total}`, "1 of 3");
});
