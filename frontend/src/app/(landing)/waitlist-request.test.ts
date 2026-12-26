import assert from "node:assert/strict";
import { test } from "node:test";

import { waitlistRequest } from "./waitlist-request.ts";

function form(values: Record<string, string>) {
  const data = new FormData();
  for (const [name, value] of Object.entries(values)) data.set(name, value);
  return data;
}

test("a request needs an email and a reason", () => {
  assert.equal(waitlistRequest(form({ email: "sam@example.com", reason: "  " })), null);
  assert.equal(waitlistRequest(form({ reason: "Job search" })), null);
});

test("a request sends the trimmed answers and the captcha's token", () => {
  assert.deepEqual(
    waitlistRequest(
      form({ email: " sam@example.com ", reason: " Job search ", "cf-turnstile-response": "t" }),
    ),
    { email: "sam@example.com", reason: "Job search", captcha_token: "t" },
  );
});
