import assert from "node:assert/strict";
import { test } from "node:test";

import { readJsonObject } from "./read-json.ts";

const post = (body: string) => new Request("http://x.test/", { method: "POST", body });

test("an object body is returned", async () => {
  assert.deepEqual(await readJsonObject(post('{"a":1}')), { a: 1 });
});

test("bad JSON, null, arrays and scalars give null", async () => {
  for (const body of ["", "{", "null", "[]", "5", '"s"']) {
    assert.equal(await readJsonObject(post(body)), null, body);
  }
});
