import assert from "node:assert/strict";
import { test } from "node:test";

import { resetEntries, saveEntries } from "./unsaved-entries.ts";

test("every change is saved, one after another", async () => {
  const order: string[] = [];
  const entry = (name: string) => ({
    staged: true,
    save: async () => {
      order.push(`${name} starts`);
      await Promise.resolve();
      order.push(`${name} ends`);
      return null;
    },
  });
  assert.equal(await saveEntries([entry("a"), entry("b")]), null);
  assert.deepEqual(order, ["a starts", "a ends", "b starts", "b ends"]);
});

test("a refused save is said, and the others are still saved", async () => {
  let saved = false;
  const error = await saveEntries([
    { staged: true, save: async () => "HireLoop is down." },
    {
      staged: true,
      save: async () => {
        saved = true;
        return null;
      },
    },
  ]);
  assert.equal(error, "HireLoop is down.");
  assert.equal(saved, true);
});

test("one reason is said once", async () => {
  const down = { staged: true, save: async () => "HireLoop is down." };
  assert.equal(await saveEntries([down, down]), "HireLoop is down.");
});

test("a save that throws is an error, never a success", async () => {
  const error = await saveEntries([
    { staged: false, save: () => Promise.reject(new Error("offline")) },
  ]);
  assert.equal(error, "Could not reach the server.");
});

test("discarding puts every value back", () => {
  let resets = 0;
  resetEntries([
    { staged: true, reset: () => (resets += 1) },
    { staged: false },
    { staged: false, reset: () => (resets += 1) },
  ]);
  assert.equal(resets, 2);
});
