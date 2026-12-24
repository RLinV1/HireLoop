import assert from "node:assert/strict";
import { afterEach, test } from "node:test";

import { jobLogo } from "./job-logo.ts";

const UPLOAD = "https://s8-recruiting.cdn.greenhouse.io/logos/acme.png";
const before = process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID;

afterEach(() => {
  if (before === undefined) delete process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID;
  else process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID = before;
});

test("the uploaded logo first, then the website's icon from the stack", () => {
  delete process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID;
  assert.deepEqual(jobLogo({ logo_url: UPLOAD, company_domain: "goldmansachs.com" }), [
    null,
    UPLOAD,
    "/company-logos/goldmansachs.com?v=2",
  ]);
});

test("a Google favicon link is never loaded: the stack's icon stands in", () => {
  delete process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID;
  const google = "https://www.google.com/s2/favicons?domain=wsp.com&sz=128";
  assert.deepEqual(jobLogo({ logo_url: google, company_domain: "wsp.com" }), [
    null,
    null,
    "/company-logos/wsp.com?v=2",
  ]);
});

test("Brandfetch comes first only when the self-hoster set its client ID", () => {
  process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID = "client-id";
  assert.deepEqual(jobLogo({ logo_url: UPLOAD, company_domain: "goldmansachs.com" }), [
    "https://cdn.brandfetch.io/goldmansachs.com/fallback/404/icon?c=client-id",
    UPLOAD,
    "/company-logos/goldmansachs.com?v=2",
  ]);
});

test("no website and no upload leaves only the initials", () => {
  delete process.env.NEXT_PUBLIC_BRANDFETCH_CLIENT_ID;
  assert.deepEqual(jobLogo({ logo_url: null, company_domain: null }), [null, null, null]);
  assert.deepEqual(jobLogo({ logo_url: UPLOAD }), [null, UPLOAD, null]);
});
