import assert from "node:assert/strict";
import { test } from "node:test";

import { routeOrigin } from "./route-origin.ts";

const bound = { origin: "http://0.0.0.0:3000", protocol: "http:" };
const req = (headers: Record<string, string>) => ({
  headers: new Headers(headers),
  nextUrl: bound,
});

test("uses the Host the browser sent, not the bound address", () => {
  assert.equal(routeOrigin(req({ host: "localhost:3000" })), "http://localhost:3000");
});

test("takes the scheme from x-forwarded-proto behind a proxy", () => {
  assert.equal(
    routeOrigin(req({ host: "hireloop.example.com", "x-forwarded-proto": "https" })),
    "https://hireloop.example.com",
  );
});

test("falls back to the bound origin with no Host header", () => {
  assert.equal(routeOrigin(req({})), "http://0.0.0.0:3000");
});
