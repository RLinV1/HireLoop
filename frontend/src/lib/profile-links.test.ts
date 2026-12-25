import assert from "node:assert/strict";
import { test } from "node:test";

import { callingCode, phoneText } from "./profile-links.ts";

test("a U.S. number prints with its country code and dashes", () => {
  assert.equal(phoneText("16467368801"), "+1 646-736-8801");
  assert.equal(phoneText("6467368801"), "+1 646-736-8801");
  assert.equal(phoneText("(646) 736-8801"), "+1 646-736-8801");
  assert.equal(phoneText("+1 646.736.8801"), "+1 646-736-8801");
});

test("any other number prints as typed", () => {
  assert.equal(phoneText("+44 20 7946 0958"), "+44 20 7946 0958");
  assert.equal(phoneText("646-736-8801 ext 2"), "646-736-8801 ext 2");
  assert.equal(phoneText("736-8801"), "736-8801");
});

test("a saved phone country other than +1 prints the number as typed", () => {
  assert.equal(phoneText("2079460958", "+44"), "2079460958");
  assert.equal(phoneText("6467368801", "+1"), "+1 646-736-8801");
  assert.equal(phoneText("6467368801", null), "+1 646-736-8801");
});

test("a phone country code is stored as a plus and its digits", () => {
  for (const typed of ["44", "+44", "0044", "+ 44", " (+44) "])
    assert.equal(callingCode(typed), "+44");
  assert.equal(callingCode("1"), "+1");
  assert.equal(callingCode("+353"), "+353");
  assert.equal(callingCode(""), null);
  assert.equal(callingCode("   "), null);
});

test("anything that is not a calling code is refused", () => {
  for (const bad of ["0", "+0", "+01", "1234", "+", "00", "UK", "+4a", "United Kingdom"]) {
    assert.equal(callingCode(bad), "invalid", bad);
  }
});
