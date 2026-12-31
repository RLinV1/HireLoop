import assert from "node:assert/strict";
import { test } from "node:test";

import { isBusy, rowAfter, shortcutOf } from "./shortcuts.ts";

const press = (key: string, more = {}) =>
  shortcutOf({ key, repeat: false, altKey: false, ctrlKey: false, metaKey: false, ...more });

test("each key has its shortcut, with Caps Lock on too", () => {
  assert.deepEqual(
    ["j", "K", "s", "A", "x", "/", "?"].map((key) => press(key)),
    ["next", "previous", "save", "apply", "dismiss", "search", "help"],
  );
  assert.equal(press("q"), null);
});

test("a browser shortcut such as Ctrl+S is left alone", () => {
  for (const held of ["altKey", "ctrlKey", "metaKey"])
    assert.equal(press("s", { [held]: true }), null);
});

test("a held key moves on but never saves twice", () => {
  assert.equal(press("j", { repeat: true }), "next");
  assert.equal(press("s", { repeat: true }), null);
  assert.equal(press("x", { repeat: true }), null);
});

test("J and K move one row and stop at the ends", () => {
  assert.equal(rowAfter("next", { focused: 1, last: 1, count: 5 }), 2);
  assert.equal(rowAfter("next", { focused: 4, last: 4, count: 5 }), 4);
  assert.equal(rowAfter("previous", { focused: 0, last: 0, count: 5 }), 0);
  assert.equal(rowAfter("next", { focused: -1, last: null, count: 5 }), 0);
  assert.equal(rowAfter("next", { focused: -1, last: null, count: 0 }), null);
});

test("after a card leaves the list, J goes to the one that took its place", () => {
  assert.equal(rowAfter("next", { focused: -1, last: 2, count: 4 }), 2);
  assert.equal(rowAfter("previous", { focused: -1, last: 2, count: 4 }), 1);
  assert.equal(rowAfter("next", { focused: -1, last: 4, count: 4 }), 3);
});

test("typing and open menus keep their keys", () => {
  const inside = (found: string) =>
    ({
      closest: (selector: string) => (selector.includes(found) ? {} : null),
    }) as unknown as Element;
  for (const place of [
    "input",
    "textarea",
    "select",
    "[role=dialog]",
    "[role=menu]",
    "[role=listbox]",
  ])
    assert.equal(isBusy(inside(place)), true, place);
  assert.equal(isBusy(inside("[role=tablist]")), false);
  assert.equal(isBusy(inside("[role=tablist]"), "[role=tablist]"), true);
  assert.equal(isBusy(null), false);
});
