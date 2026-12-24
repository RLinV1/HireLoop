import assert from "node:assert/strict";
import { test } from "node:test";
import { oneAtATime } from "../src/core/one-at-a-time.ts";

function gate() {
  let open!: () => void;
  const p = new Promise<void>((r) => (open = r));
  return { p, open };
}

test("runs once when nothing else asks", async () => {
  let runs = 0;
  const run = oneAtATime(async () => {
    runs++;
  });
  await run();
  assert.equal(runs, 1);
});

test("a call while it runs makes one more run after, never two at once", async () => {
  let runs = 0;
  let live = 0;
  let most = 0;
  const gates = [gate(), gate()];
  const run = oneAtATime(async () => {
    live++;
    most = Math.max(most, live);
    await gates[runs++]!.p;
    live--;
  });
  const first = run();
  // Three calls during the first run: one more run, not three.
  void run();
  void run();
  const last = run();
  gates[0]!.open();
  await Promise.resolve();
  gates[1]!.open();
  await first;
  await last;
  assert.equal(runs, 2);
  assert.equal(most, 1);
});

test("a run asked for during a failing one still happens", async () => {
  let runs = 0;
  const g = gate();
  const run = oneAtATime(async () => {
    runs++;
    if (runs === 1) {
      await g.p;
      throw new Error("offline");
    }
  });
  const first = run();
  void run();
  g.open();
  await first;
  assert.equal(runs, 2);
});

test("a failure with nothing asked for meanwhile reaches the caller, and the next call runs", async () => {
  let runs = 0;
  const run = oneAtATime(async () => {
    runs++;
    if (runs === 1) throw new Error("offline");
  });
  await assert.rejects(run(), /offline/);
  await run();
  assert.equal(runs, 2);
});
