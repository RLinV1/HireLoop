import assert from "node:assert/strict";
import { test } from "node:test";

import { moveOf } from "./board-moves.ts";

test("a card moves to any stage from Applied on", () => {
  assert.equal(moveOf("in_progress", "applied"), "move");
  assert.equal(moveOf("in_progress", "offer"), "move");
  assert.equal(moveOf("applied", "interviewing"), "move");
  assert.equal(moveOf("rejected", "applied"), "move");
});

test("a drop on the card's own column changes nothing", () => {
  assert.equal(moveOf("applied", "applied"), "same");
  assert.equal(moveOf("in_progress", "in_progress"), "same");
});

test("In Progress is never a drop target", () => {
  assert.equal(moveOf("applied", "in_progress"), "refused");
  assert.equal(moveOf("offer", "in_progress"), "refused");
});
