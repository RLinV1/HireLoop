import assert from "node:assert/strict";
import { test } from "node:test";

import { dropRefusal, moveOf } from "./board-moves.ts";

test("a card moves to any stage from Applied on", () => {
  assert.equal(moveOf("saved", "applied"), "move");
  assert.equal(moveOf("in_progress", "offer"), "move");
  assert.equal(moveOf("applied", "interviewing"), "move");
  assert.equal(moveOf("rejected", "applied"), "move");
});

test("a drop on the card's own column changes nothing", () => {
  assert.equal(moveOf("applied", "applied"), "same");
  assert.equal(moveOf("saved", "saved"), "same");
  assert.equal(moveOf("in_progress", "in_progress"), "same");
});

test("Saved and In Progress are never drop targets", () => {
  assert.equal(moveOf("applied", "saved"), "refused");
  assert.equal(moveOf("offer", "in_progress"), "refused");
  assert.equal(moveOf("saved", "in_progress"), "refused");
  assert.equal(moveOf("in_progress", "saved"), "refused");
});

test("a refused column says why", () => {
  assert.match(dropRefusal("in_progress"), /extension/i);
  assert.match(dropRefusal("saved"), /Saved/);
});
