import assert from "node:assert/strict";
import { test } from "node:test";

import {
  asksForCodes,
  codesConnect,
  needsConnect,
  showCodes,
  waitsForGoogle,
} from "./gmail-codes-step.ts";

const status = (over = {}) => ({
  oauth_available: true,
  read_codes: false,
  can_read: false,
  ...over,
});

test("the switch is hidden when Google sign-in is not offered to this server and codes are off", () => {
  assert.equal(showCodes(status({ oauth_available: false })), false);
  assert.equal(showCodes(status({ oauth_available: false, can_read: true })), false);
});

test("the switch is shown when reading is possible, or codes are already on", () => {
  assert.equal(showCodes(status()), true);
  assert.equal(showCodes(status({ oauth_available: false, read_codes: true })), true);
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
  assert.equal(asksForCodes("codes", status({ can_read: true })), false);
  assert.equal(asksForCodes("codes", status({ oauth_available: false })), false);
});

test("codes show Connect until Google lets HireLoop read, then a switch", () => {
  assert.equal(needsConnect(status()), true);
  assert.equal(needsConnect(status({ can_read: true })), false);
  assert.equal(needsConnect(status({ can_read: true, read_codes: true })), false);
});

test("a permission Google took back shows Connect again", () => {
  assert.equal(needsConnect(status({ read_codes: true })), true);
});

test("on the live site Gmail's own Connect asks for codes, the one thing that needs it", () => {
  const live = { connected: false, notices_from: "notices@example.com" };
  assert.equal(codesConnect({ ...status(), ...live }), "gmail");
  assert.equal(codesConnect({ ...status({ can_read: true }), ...live, connected: true }), null);
});

test("a connected Gmail that can't be read asks to allow codes, in the same row", () => {
  const sends = { ...status(), connected: true, notices_from: null };
  assert.equal(codesConnect(sends), "allow");
  assert.equal(codesConnect({ ...sends, notices_from: "notices@example.com" }), "allow");
  assert.equal(codesConnect({ ...sends, can_read: true }), null);
  assert.equal(codesConnect({ ...sends, oauth_available: false }), null);
});

test("a Gmail not connected yet has one Connect, whatever it is used for", () => {
  assert.equal(codesConnect({ ...status(), connected: false, notices_from: null }), null);
});
