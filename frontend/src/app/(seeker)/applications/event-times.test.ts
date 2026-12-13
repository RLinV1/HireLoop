import assert from "node:assert/strict";
import test from "node:test";

import { QUARTERS, endFor, endOptions, endsAtTime, minutesOf } from "./event-times.ts";

test("QUARTERS runs from midnight to the day's last quarter hour", () => {
  assert.equal(QUARTERS.length, 96);
  assert.equal(QUARTERS[0], "00:00");
  assert.equal(QUARTERS.at(-1), "23:45");
});

test("endFor gives an hour on", () => {
  assert.equal(endFor("09:00"), "10:00");
  assert.equal(endFor("22:30"), "23:30");
});

test("endFor stops at the day's last quarter", () => {
  assert.equal(endFor("23:00"), "23:45");
  assert.equal(endFor("23:30"), "23:45");
});

test("endFor gives no end for a start with no later quarter", () => {
  // 23:45 used to get 23:45 as its end, which the API refuses
  // (ends_at <= at, backend/app/schemas/tracker.py).
  assert.equal(endFor("23:45"), "");
});

test("endOptions lists each later quarter with its length", () => {
  assert.deepEqual(endOptions("23:00"), [
    { value: "23:15", label: "11:15 PM (15 min)" },
    { value: "23:30", label: "11:30 PM (30 min)" },
    { value: "23:45", label: "11:45 PM (45 min)" },
  ]);
  assert.equal(endOptions("09:00")[3].label, "10:00 AM (1 hr)");
  assert.equal(endOptions("09:00")[5].label, "10:30 AM (1.5 hrs)");
});

test("endOptions is empty after the day's last quarter", () => {
  assert.deepEqual(endOptions("23:45"), []);
});

test("endsAtTime sends only an end after the start", () => {
  assert.equal(endsAtTime("09:00", "10:00"), "10:00");
  assert.equal(endsAtTime("23:45", "23:45"), null);
  assert.equal(endsAtTime("23:45", ""), null);
  assert.equal(endsAtTime("10:00", "09:00"), null);
});

test("minutesOf counts from midnight", () => {
  assert.equal(minutesOf("00:00"), 0);
  assert.equal(minutesOf("23:45"), 23 * 60 + 45);
});
