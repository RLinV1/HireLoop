import assert from "node:assert/strict";
import test from "node:test";
import { backgroundFor, parseAppearance } from "../src/core/appearance.ts";

test("a stored appearance that isn't one of the three is System", () => {
  assert.equal(parseAppearance("dark"), "dark");
  assert.equal(parseAppearance("light"), "light");
  assert.equal(parseAppearance("system"), "system");
  assert.equal(parseAppearance(undefined), "system");
  assert.equal(parseAppearance("DARK"), "system");
  assert.equal(parseAppearance(1), "system");
});

test("the window starts in each theme's canvas color", () => {
  assert.equal(backgroundFor(true), "#0f1117");
  assert.equal(backgroundFor(false), "#fcfcfc");
});
