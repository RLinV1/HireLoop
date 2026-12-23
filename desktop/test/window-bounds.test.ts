import { test } from "node:test";
import assert from "node:assert/strict";
import { reachable } from "../src/core/window-bounds.ts";

const laptop = { x: 0, y: 0, width: 1440, height: 900 };
const monitor = { x: 1440, y: 0, width: 2560, height: 1440 };

test("a window on a screen opens where it was", () => {
  assert.ok(reachable({ x: 100, y: 100, width: 1200, height: 800 }, [laptop]));
  assert.ok(reachable({ x: 1300, y: 50, width: 1200, height: 800 }, [laptop]));
  assert.ok(reachable({ x: 2000, y: 100, width: 1200, height: 800 }, [laptop, monitor]));
});

test("a window left on an unplugged monitor, or with its title bar off the top, doesn't", () => {
  assert.ok(!reachable({ x: 2000, y: 100, width: 1200, height: 800 }, [laptop]));
  assert.ok(!reachable({ x: 100, y: -600, width: 1200, height: 800 }, [laptop]));
  assert.ok(!reachable({ x: 1400, y: 100, width: 1200, height: 800 }, [laptop]));
});
