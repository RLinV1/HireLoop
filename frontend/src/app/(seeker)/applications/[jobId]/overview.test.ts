import assert from "node:assert/strict";
import { test } from "node:test";

import type { Connections } from "@/lib/connections";
import { peopleToShow } from "./overview.ts";

const connections = {
  known: [
    { name: "Ana Diaz", position: "Engineer" },
    { name: "Bo Li", position: "" },
  ],
  known_total: 5,
  contacts: [
    { role: "Recruiter", name: "Cam Roy", email: null },
    { role: "Recruiting Team", name: null, email: "jobs@example.com" },
  ],
  found: [
    { name: "ana diaz", title: "Engineer II" },
    { name: "Dee Fox", title: "Manager" },
  ],
} as unknown as Connections;

test("people the user knows come first, each person once, and the rest are counted", () => {
  const { people, more } = peopleToShow(connections);
  assert.deepEqual(people, [
    { name: "Ana Diaz", about: "Engineer" },
    { name: "Bo Li", about: "" },
    { name: "Cam Roy", about: "Recruiter" },
  ]);
  assert.equal(more, 4);
});

test("no connections show nobody", () => {
  assert.deepEqual(peopleToShow(null), { people: [], more: 0 });
});
