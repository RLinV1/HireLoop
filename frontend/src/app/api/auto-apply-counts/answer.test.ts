import assert from "node:assert/strict";
import { test } from "node:test";

import { SIGNED_OUT, countsAnswer } from "./answer.ts";

test("passes on the two counts, and nothing else", () => {
  const answer = countsAnswer(200, { queued: 2, needs_you: 1, applicant: "a" });
  assert.deepEqual(answer, { status: 200, body: { queued: 2, needs_you: 1 } });
});

test("an empty queue is zero, not a failure", () => {
  assert.deepEqual(countsAnswer(200, { queued: 0, needs_you: 0 }), {
    status: 200,
    body: { queued: 0, needs_you: 0 },
  });
});

test("a token the API refuses is signed out", () => {
  assert.deepEqual(countsAnswer(401, null), SIGNED_OUT);
  assert.equal(SIGNED_OUT.status, 401);
});

test("other failures are 502 with a fixed sentence, never the API's own", () => {
  for (const [status, body] of [
    [null, null],
    [403, { detail: "internal detail" }],
    [500, null],
    [200, { detail: "not counts" }],
    [200, { queued: "2", needs_you: 1 }],
    [200, null],
  ] as const) {
    const answer = countsAnswer(status, body);
    assert.equal(answer.status, 502);
    assert.deepEqual(answer.body, { error: "Couldn't read the queue." });
  }
});
