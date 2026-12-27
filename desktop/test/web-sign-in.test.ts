import { test } from "node:test";
import assert from "node:assert/strict";
import { challengeOf, isProviderSignIn, WebSignIn } from "../src/core/web-sign-in.ts";

const WEB = "https://hireloop.example.com";
const code = "a".repeat(42) + "_";
const link = `hireloop://signed-in?code=${code}`;

test("the challenge is the standard's own example", () => {
  assert.equal(
    challengeOf("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),
    "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM",
  );
});

test("only the sign-in service's own page counts as a provider sign-in", () => {
  assert.ok(isProviderSignIn("https://supabase.example.com/auth/v1/authorize?provider=google"));
  assert.ok(!isProviderSignIn("https://supabase.example.com/auth/v1/user/identities/authorize"));
  assert.ok(!isProviderSignIn("https://boards.greenhouse.io/acme"));
  assert.ok(!isProviderSignIn("not a url"));
});

test("a link that answers a sign-in started here opens the hand-over once", () => {
  const signIn = new WebSignIn();
  const challenge = new URL(signIn.start(WEB)).searchParams.get("challenge");
  const page = signIn.finish(["HireLoop.exe", link], WEB);
  const given = new URLSearchParams(page!.split("#")[1]);
  assert.equal(given.get("code"), code);
  assert.equal(challengeOf(given.get("verifier")!), challenge);
  assert.equal(given.get("next"), "/home");
  assert.equal(signIn.finish([link], WEB), null);
});

test("any other link is ignored", () => {
  const signIn = new WebSignIn();
  assert.equal(signIn.finish([link], WEB), null);
  signIn.start(WEB);
  for (const bad of [
    "hireloop://signed-in",
    `hireloop://other?code=${code}`,
    "hireloop://signed-in?code=short",
    `${link}&next=x`,
    `https://signed-in?code=${code}`,
  ]) {
    assert.equal(signIn.finish([bad], WEB), null, bad);
  }
  assert.equal(signIn.finish([link], "https://other.example.com"), null);
  assert.ok(signIn.finish([link], WEB));
});

test("changing the server forgets the sign-in", () => {
  const signIn = new WebSignIn();
  signIn.start(WEB);
  signIn.forget();
  assert.equal(signIn.finish([link], WEB), null);
});
