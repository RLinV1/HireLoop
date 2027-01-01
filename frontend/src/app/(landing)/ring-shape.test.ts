import assert from "node:assert/strict";
import { test } from "node:test";

import { colorAt, frameBudget, pointAt, RINGS } from "./ring-shape.ts";

for (const [name, ring] of Object.entries(RINGS)) {
  test(`the ${name} ring starts at the top, runs clockwise and closes`, () => {
    const top = pointAt(ring, 0);
    assert.ok(Math.abs(top.x) < 1e-6 && Math.abs(top.y - ring.halfHeight) < 1e-6);
    assert.ok(pointAt(ring, 0.01).x > 0);
    const end = pointAt(ring, 1);
    assert.ok(Math.hypot(end.x - top.x, end.y - top.y) < 1e-6);
  });

  test(`the ${name} ring has even steps and stays in its box`, () => {
    const steps = 400;
    const points = Array.from({ length: steps }, (_, i) => pointAt(ring, i / steps));
    const gaps = points.map((p, i) => {
      const q = points[(i + 1) % steps];
      return Math.hypot(p.x - q.x, p.y - q.y);
    });
    assert.ok(Math.max(...gaps) / Math.min(...gaps) < 1.02);
    for (const p of points) {
      assert.ok(Math.abs(p.x) <= ring.halfWidth + 1e-6 && Math.abs(p.y) <= ring.halfHeight + 1e-6);
      assert.ok(Math.abs(Math.hypot(p.nx, p.ny) - 1) < 1e-6);
    }
  });
}

test("the ring's colours are the flat ring's, and meet at the top", () => {
  assert.deepEqual(colorAt(0), [0xa9, 0xcc, 0xfb]);
  assert.deepEqual(colorAt(1), colorAt(0));
  assert.deepEqual(colorAt(0.14), [0xb9, 0xc4, 0xfd]);
});

const feed = (budget: (ms: number) => string, ms: number, frames = 200) => {
  const said = new Set<string>();
  for (let i = 0; i < frames; i += 1) said.add(budget(ms));
  return said;
};

test("a smooth device is left alone", () => {
  assert.deepEqual([...feed(frameBudget(), 16.7)], ["ok"]);
  assert.deepEqual([...feed(frameBudget(), 8.3)], ["ok"]);
});

test("a slow device first draws fewer pixels, then stands still", () => {
  const budget = frameBudget();
  assert.ok(feed(budget, 50).has("lighter"));
  assert.ok(feed(budget, 50).has("still"));
});

test("one long frame, such as a page still loading, is not a slow device", () => {
  const budget = frameBudget();
  for (let i = 0; i < 300; i += 1) assert.equal(budget(i % 50 === 10 ? 180 : 16), "ok");
});

test("a browser that caps pages at 30 frames a second keeps its 3D", () => {
  const budget = frameBudget();
  const verdicts = Array.from({ length: 240 }, () => budget(33.4));
  assert.deepEqual([...new Set(verdicts)], ["ok"]);
});
