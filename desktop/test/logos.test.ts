import { test } from "node:test";
import assert from "node:assert/strict";
import { LogoCache, dataUrl } from "../src/core/logos.ts";
import { companyLetter } from "../src/core/job-format.ts";

const png = { type: "image/png", bytes: new Uint8Array([1, 2, 3]) };

test("each domain is asked once, a miss too", async () => {
  const asked: string[] = [];
  const cache = new LogoCache(async (d) => {
    asked.push(d);
    return d === "acme.com" ? png : null;
  });
  assert.equal(await cache.get("acme.com"), "data:image/png;base64,AQID");
  assert.equal(await cache.get("ACME.com"), "data:image/png;base64,AQID");
  assert.equal(await cache.get("none.com"), null);
  assert.equal(await cache.get("none.com"), null);
  assert.deepEqual(asked, ["acme.com", "none.com"]);
});

test("a failed request is asked again next time", async () => {
  let n = 0;
  const cache = new LogoCache(async () => {
    n++;
    if (n === 1) throw new Error("offline");
    return png;
  });
  assert.equal(await cache.get("acme.com"), null);
  assert.equal(await cache.get("acme.com"), "data:image/png;base64,AQID");
  assert.equal(n, 2);
});

test("the cache keeps the newest and empties at sign-out", async () => {
  const cache = new LogoCache(async () => png, 2);
  await cache.get("a.com");
  await cache.get("b.com");
  await cache.get("a.com");
  await cache.get("c.com");
  assert.equal(cache.size, 2);
  cache.clear();
  assert.equal(cache.size, 0);
});

test("only the server's own image types become a data: URL", () => {
  assert.equal(dataUrl({ type: "text/html", bytes: new Uint8Array([1]) }), null);
  assert.equal(dataUrl({ type: "image/svg+xml", bytes: new Uint8Array([60]) }), "data:image/svg+xml;base64,PA==");
});

test("the letter is the company's first letter or digit", () => {
  assert.equal(companyLetter("acmeworks"), "A");
  assert.equal(companyLetter("  (3M)"), "3");
  assert.equal(companyLetter("Émile"), "É");
  assert.equal(companyLetter("!!"), "?");
});
