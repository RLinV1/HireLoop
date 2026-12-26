import assert from "node:assert/strict";
import { test } from "node:test";

import { failureMessage, ALL_ON, providersFromSettings } from "./sign-in-providers.ts";

const NONE = { google: false, linkedin_oidc: false, github: false };
const off = { external: { ...NONE, email: true } };

test("a stack with every provider off shows no button", () => {
  assert.deepEqual(providersFromSettings(off, false), NONE);
});

test("the auth service's own flags turn each button on", () => {
  const body = { external: { google: true, linkedin_oidc: true, github: true } };
  assert.deepEqual(providersFromSettings(body, false), ALL_ON);
  for (const name of ["google", "linkedin_oidc", "github"])
    assert.deepEqual(providersFromSettings({ external: { [name]: true } }, false), {
      ...NONE,
      [name]: true,
    });
});

test("HireLoop's own Google callback turns Google on while the auth service has it off", () => {
  assert.deepEqual(providersFromSettings(off, true), { ...NONE, google: true });
});

test("an answer that is not settings is unreadable", () => {
  assert.equal(providersFromSettings(null, false), null);
  assert.equal(providersFromSettings({}, false), null);
  assert.equal(providersFromSettings({ external: "x" }, false), null);
});

test("the failure message names only the providers shown", () => {
  assert.match(failureMessage(ALL_ON), /with Google, LinkedIn, or GitHub\./);
  assert.match(failureMessage({ ...ALL_ON, github: false }), /with Google or LinkedIn\./);
  assert.match(failureMessage({ ...NONE, google: true }), /with Google\./);
  assert.match(failureMessage({ ...NONE, linkedin_oidc: true }), /with LinkedIn\./);
  assert.match(failureMessage({ ...NONE, github: true }), /with GitHub\./);
  assert.doesNotMatch(failureMessage(NONE), /Google|LinkedIn|GitHub/);
});
