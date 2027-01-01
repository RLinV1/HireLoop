import assert from "node:assert/strict";
import { test } from "node:test";

import { calendarReady } from "./calendar-ready.ts";

test("the row waits for Google until the calendar is connected and signed in", () => {
  assert.equal(calendarReady({ connected: false, needs_sign_in: false }), false);
  assert.equal(calendarReady({ connected: true, needs_sign_in: true }), false);
  assert.equal(calendarReady({ connected: true, needs_sign_in: false }), true);
});
