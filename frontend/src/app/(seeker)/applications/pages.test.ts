import assert from "node:assert/strict";
import { test } from "node:test";

import { readPages, shownOf } from "./pages.ts";

const ALL = Array.from({ length: 230 }, (_, i) => ({ id: `e${i}` }));

function reader() {
  const asked: (string | null)[] = [];
  const read = async (limit: number, before: string | null) => {
    asked.push(before);
    const from = before ? ALL.findIndex(({ id }) => id === before) + 1 : 0;
    return ALL.slice(from, from + limit);
  };
  return { asked, read };
}

test("every event is read, a page at a time", async () => {
  const { asked, read } = reader();
  assert.deepEqual(await readPages(read), ALL);
  assert.deepEqual(asked, [null, "e99", "e199"]);
});

test("reading stops once there is enough", async () => {
  const { asked, read } = reader();
  const rows = await readPages(read, (all) => all.some(({ id }) => id === "e60"), 50);
  assert.equal(rows.length, 100);
  assert.deepEqual(asked, [null, "e49"]);
});

test("a bad count in the address shows the first page", () => {
  for (const raw of [undefined, "x", "-1", "10", ["100", "200"]]) assert.equal(shownOf(raw), 50);
  assert.equal(shownOf("150"), 150);
  assert.equal(shownOf("999999"), 5000);
});
