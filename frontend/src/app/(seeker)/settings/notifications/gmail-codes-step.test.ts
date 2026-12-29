import assert from "node:assert/strict";
import { test } from "node:test";

import { codesStep, showCodes } from "./gmail-codes-step.ts";

const status = (over = {}) => ({
  oauth_available: true,
  read_codes: false,
  read_replies: false,
  ...over,
});

test("the switch is hidden when Google sign-in is not offered to this account and codes are off", () => {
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
