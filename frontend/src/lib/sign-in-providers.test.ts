import assert from "node:assert/strict";
import { test } from "node:test";

import { failureMessage, ALL_ON, providersFromSettings } from "./sign-in-providers.ts";

const off = { external: { google: false, linkedin_oidc: false, email: true } };

test("a stack with both providers off shows neither button", () => {
  assert.deepEqual(providersFromSettings(off, false), { google: false, linkedin_oidc: false });
});

test("the auth service's own flags turn each button on", () => {
  const body = { external: { google: true, linkedin_oidc: true } };
  assert.deepEqual(providersFromSettings(body, false), ALL_ON);
  const one = { external: { google: false, linkedin_oidc: true } };
  assert.deepEqual(providersFromSettings(one, false), { google: false, linkedin_oidc: true });
});

test("HireLoop's own Google callback turns Google on while the auth service has it off", () => {
  assert.deepEqual(providersFromSettings(off, true), { google: true, linkedin_oidc: false });
});

test("an answer that is not settings is unreadable", () => {
  assert.equal(providersFromSettings(null, false), null);
  assert.equal(providersFromSettings({}, false), null);
  assert.equal(providersFromSettings({ external: "x" }, false), null);
});

test("the failure message names only the providers shown", () => {
  assert.match(failureMessage(ALL_ON), /Google or LinkedIn/);
  assert.match(failureMessage({ google: true, linkedin_oidc: false }), /with Google\./);
  assert.match(failureMessage({ google: false, linkedin_oidc: true }), /with LinkedIn\./);
  assert.doesNotMatch(failureMessage({ google: false, linkedin_oidc: false }), /Google|LinkedIn/);
});
