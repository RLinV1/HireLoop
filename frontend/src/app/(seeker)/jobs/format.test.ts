import assert from "node:assert/strict";
import { test } from "node:test";

import { placesOf, relistedNote } from "./format.ts";

test("a US place loses its country prefix and an HQ tag", () => {
  assert.deepEqual(placesOf("USA Wilmington, MA - HQ"), ["Wilmington, MA"]);
  assert.deepEqual(placesOf("US - Pittsburgh, PA"), ["Pittsburgh, PA"]);
  assert.deepEqual(placesOf("United States: Austin, TX (HQ)"), ["Austin, TX"]);
});

test("a remote place and a place abroad keep their words", () => {
  assert.deepEqual(placesOf("US Remote"), ["US Remote"]);
  assert.deepEqual(placesOf("Remote, US"), ["Remote, US"]);
  assert.deepEqual(placesOf("Canada - Richmond Hill, ON"), ["Canada - Richmond Hill, ON"]);
  assert.deepEqual(placesOf("USA"), ["USA"]);
});

test("a relisted job says both dates, and one known date says nothing", () => {
  const now = new Date("2027-01-10T00:00:00Z");
  assert.equal(
    relistedNote("2026-11-12T00:00:00Z", "2027-01-05T23:00:00Z", now),
    "First listed Nov 12, 2026, listed again Jan 5",
  );
  assert.equal(relistedNote("2026-11-12T00:00:00Z", null, now), null);
  assert.equal(relistedNote(undefined, undefined, now), null);
});
