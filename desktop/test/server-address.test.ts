import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { InvalidAddress, addressCandidates, isPrivateHost, parseServerAddress } from "../src/core/server-address.ts";

test("https anywhere, with no trailing slash", () => {
  assert.equal(parseServerAddress("https://hireloop.example.com/"), "https://hireloop.example.com");
  assert.equal(parseServerAddress("  hireloop.example.com  "), "https://hireloop.example.com");
  assert.equal(parseServerAddress("https://Example.com:8443/api/"), "https://example.com:8443/api");
});

test("plain http only for this computer and private networks", () => {
  assert.equal(parseServerAddress("http://localhost:8000"), "http://localhost:8000");
  assert.equal(parseServerAddress("http://127.0.0.1:8000"), "http://127.0.0.1:8000");
  assert.equal(parseServerAddress("http://192.168.1.20:8000"), "http://192.168.1.20:8000");
  assert.equal(parseServerAddress("http://nas.local:8000"), "http://nas.local:8000");
  assert.equal(parseServerAddress("http://[::1]:8000"), "http://[::1]:8000");
  assert.throws(() => parseServerAddress("http://hireloop.example.com"), /https:\/\//);
  assert.throws(() => parseServerAddress("http://8.8.8.8"), InvalidAddress);
  assert.equal(parseServerAddress("http://hireloop:3000"), "http://hireloop:3000");
  assert.equal(parseServerAddress("NAS:3000"), "http://nas:3000");
  for (const number of ["http://134744072", "http://0x08080808"]) {
    assert.throws(() => parseServerAddress(number), InvalidAddress, `${number} is 8.8.8.8`);
    assert.ok(!isPrivateHost(number.slice(7)), number);
  }
  // A public host that only looks private.
  assert.throws(() => parseServerAddress("http://192.168.1.20.nip.io"), InvalidAddress);
});

test("an address with no scheme is http at home and https elsewhere", () => {
  assert.equal(parseServerAddress("localhost:3000"), "http://localhost:3000");
  assert.equal(parseServerAddress("192.168.1.20:3000"), "http://192.168.1.20:3000");
  assert.equal(parseServerAddress("hireloop.example.com:3000"), "https://hireloop.example.com:3000");
});

test("no user name, query or fragment, even empty ones", () => {
  for (const bad of [
    "https://me@example.com",
    "https://me:pw@example.com",
    "https://example.com/?",
    "https://example.com/#",
    "https://example.com/?a=1",
    "https://example.com/#x",
  ]) {
    assert.throws(() => parseServerAddress(bad), InvalidAddress, bad);
  }
});

test("only web addresses", () => {
  for (const bad of ["", "   ", "file:///etc/passwd", "javascript:alert(1)", "ftp://example.com", "https://"]) {
    assert.throws(() => parseServerAddress(bad), InvalidAddress, bad);
  }
});

test("private hosts", () => {
  for (const h of [
    "localhost",
    "a.localhost",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "169.254.1.1",
    "fd00::1",
    "[fe80::1]",
    "x.lan",
  ]) {
    assert.ok(isPrivateHost(h), h);
  }
  for (const h of ["172.32.0.1", "11.0.0.1", "example.com", "fc.example.com", "256.1.1.1", "1.2.3"]) {
    assert.ok(!isPrivateHost(h), h);
  }
});

test("a pasted page address is also tried at its origin", () => {
  assert.deepEqual(addressCandidates("https://hire.example/jobs"), [
    "https://hire.example/jobs",
    "https://hire.example",
  ]);
  assert.deepEqual(addressCandidates("http://localhost:3000/settings/notifications"), [
    "http://localhost:3000/settings/notifications",
    "http://localhost:3000",
  ]);
  assert.deepEqual(addressCandidates("https://hire.example"), ["https://hire.example"]);
});

test("the shared address cases the phone apps run give the same answers here", () => {
  const cases = JSON.parse(readFileSync(new URL("../../shared/parity-cases.json", import.meta.url), "utf8"));
  for (const c of cases.server_addresses as { why: string; typed: string; parsed: string | null }[]) {
    let parsed: string | null;
    try {
      parsed = parseServerAddress(c.typed);
    } catch (e) {
      if (!(e instanceof InvalidAddress)) throw e;
      parsed = null;
    }
    assert.equal(parsed, c.parsed, c.why);
  }
});
