"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");

const request = (method, url, body) => ({ method: () => method, url: () => url, postData: () => body });
const graphql = (query) => request("POST", "https://jobs.example.test/graphql", JSON.stringify({ query }));

test("live form runs let only reads out: no mutation or subscription behind a query", async () => {
  const { readsOnly } = await import("./browser/reads-only.mjs");
  assert.equal(readsOnly(request("GET", "https://jobs.example.test/x")), true);
  assert.equal(readsOnly(graphql("query A { a }")), true);
  assert.equal(readsOnly(graphql("{ a }")), true);
  assert.equal(readsOnly(graphql("query A { a } mutation B { submit }")), false);
  assert.equal(readsOnly(graphql("query A { a } subscription B { b }")), false);
  assert.equal(readsOnly(request("POST", "https://jobs.example.test/apply", "{}")), false);
});
