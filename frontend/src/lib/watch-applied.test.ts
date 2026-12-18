import assert from "node:assert/strict";
import { afterEach, beforeEach, mock, test } from "node:test";

import { watchApplied } from "./watch-applied.ts";

class Page extends EventTarget {
  visibilityState: DocumentVisibilityState = "hidden";
  show() {
    this.visibilityState = "visible";
    this.dispatchEvent(new Event("visibilitychange"));
  }
}

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

beforeEach(() => mock.timers.enable({ apis: ["setInterval"] }));
afterEach(() => mock.timers.reset());

test("asks nothing while the page is hidden", async () => {
  const ask = mock.fn(async () => true);
  const stop = watchApplied(ask, () => {}, new Page());
  mock.timers.tick(60_000);
  await settle();
  assert.equal(ask.mock.callCount(), 0);
  stop();
});

test("a submit seen while the student was away is found when they come back", async () => {
  const page = new Page();
  const found = mock.fn();
  watchApplied(async () => true, found, page);
  page.show();
  await settle();
  assert.equal(found.mock.callCount(), 1);
  mock.timers.tick(60_000);
  await settle();
  assert.equal(found.mock.callCount(), 1);
});

test("a submit confirmed after they come back is found too", async () => {
  const page = new Page();
  const found = mock.fn();
  let applied = false;
  watchApplied(async () => applied, found, page);
  page.show();
  await settle();
  assert.equal(found.mock.callCount(), 0);
  applied = true;
  mock.timers.tick(4_000);
  await settle();
  assert.equal(found.mock.callCount(), 1);
});

test("a failed answer is asked again", async () => {
  const page = new Page();
  const found = mock.fn();
  let calls = 0;
  watchApplied(
    async () => {
      if (++calls === 1) throw new Error("offline");
      return true;
    },
    found,
    page,
  );
  page.show();
  await settle();
  mock.timers.tick(4_000);
  await settle();
  assert.equal(found.mock.callCount(), 1);
});

test("an answer that lands after the dialog closed does nothing", async () => {
  const page = new Page();
  const found = mock.fn();
  let answer: (applied: boolean) => void = () => {};
  const stop = watchApplied(() => new Promise((resolve) => (answer = resolve)), found, page);
  page.show();
  stop();
  answer(true);
  await settle();
  assert.equal(found.mock.callCount(), 0);
});
