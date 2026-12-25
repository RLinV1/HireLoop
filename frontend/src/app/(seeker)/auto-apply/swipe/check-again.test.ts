import assert from "node:assert/strict";
import { mock, test } from "node:test";

import { whenBack } from "./check-again.ts";

class Page extends EventTarget {
  visibilityState: DocumentVisibilityState = "visible";
  turn(state: DocumentVisibilityState) {
    this.visibilityState = state;
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

test("looks each time the tab comes back, never as it leaves, until stopped", () => {
  const page = new Page();
  const look = mock.fn();
  const stop = whenBack(look, page);
  assert.equal(look.mock.callCount(), 0);
  page.turn("hidden");
  assert.equal(look.mock.callCount(), 0);
  page.turn("visible");
  page.turn("hidden");
  page.turn("visible");
  assert.equal(look.mock.callCount(), 2);
  stop();
  page.turn("visible");
  assert.equal(look.mock.callCount(), 2);
});
