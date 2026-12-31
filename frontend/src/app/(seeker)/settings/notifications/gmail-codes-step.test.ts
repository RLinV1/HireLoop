import assert from "node:assert/strict";
import { test } from "node:test";

import { asksForCodes, codesStep, showCodes, waitsForGoogle } from "./gmail-codes-step.ts";

const status = (over = {}) => ({
  oauth_available: true,
  read_codes: false,
  read_replies: false,
  ...over,
});

test("the switch is hidden when Google sign-in is not offered to this server and codes are off", () => {
  assert.equal(showCodes(status({ oauth_available: false })), false);
  assert.equal(showCodes(status({ oauth_available: false, read_replies: true })), false);
});

test("the switch is shown when reading is possible, or codes are already on", () => {
  assert.equal(showCodes(status()), true);
  assert.equal(showCodes(status({ oauth_available: false, read_codes: true })), true);
});

test("turning on with Google's read permission saves it", () => {
  assert.equal(codesStep(status({ read_replies: true }), true), "patch");
});

test("turning on without Google's read permission goes to Google", () => {
  assert.equal(codesStep(status(), true), "google");
});

test("turning off always saves it", () => {
  assert.equal(codesStep(status({ read_codes: true }), false), "patch");
  assert.equal(codesStep(status({ read_codes: true, read_replies: true }), false), "patch");
});

test("only the live site says Google has not approved it, until Google is connected", () => {
  const live = { oauth_available: true, read_available: false, method: null } as const;
  assert.equal(waitsForGoogle(live), true);
  assert.equal(waitsForGoogle({ ...live, method: "smtp" }), true);
  assert.equal(waitsForGoogle({ ...live, method: "oauth" }), false);
  assert.equal(waitsForGoogle({ ...live, read_available: true }), false);
  assert.equal(waitsForGoogle({ ...live, oauth_available: false }), false);
});

test("a link that asks for codes opens Google only where Google is the next step", () => {
  assert.equal(asksForCodes("codes", status()), true);
  assert.equal(asksForCodes(null, status()), false);
  assert.equal(asksForCodes("replies", status()), false);
  assert.equal(asksForCodes("codes", status({ read_codes: true })), false);
  assert.equal(asksForCodes("codes", status({ read_replies: true })), false);
  assert.equal(asksForCodes("codes", status({ oauth_available: false })), false);
});
