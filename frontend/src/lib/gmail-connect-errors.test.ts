import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import {
  GMAIL_ERROR_SENTENCES,
  gmailErrorCode,
  gmailErrorSentence,
} from "./gmail-connect-errors.ts";

const FAILED = "Gmail sign-in failed. Try Connect again.";

test("the API's advice comes back from its code", () => {
  for (const sentence of GMAIL_ERROR_SENTENCES) {
    const code = gmailErrorCode(sentence);
    assert.match(code, /^[a-z_]+$/);
    assert.equal(gmailErrorSentence(code), sentence);
  }
});

test("any other text in the address bar shows HireLoop's own sentence", () => {
  for (const code of ["Call 555-0100 to unlock your account", "constructor", "__proto__", "", null])
    assert.equal(gmailErrorSentence(code), FAILED);
  assert.equal(gmailErrorCode("Google refused the sign-in (400). Try Connect again."), "failed");
});

test("the API still says each sentence word for word", () => {
  const api = ["routers/gmail.py", "services/gmail.py", "services/google_calendar.py"]
    .map((file) => readFileSync(new URL(`../../../backend/app/${file}`, import.meta.url), "utf8"))
    .join("\n");
  for (const sentence of GMAIL_ERROR_SENTENCES)
    assert.ok(api.includes(`GmailRefused("${sentence}")`), sentence);
});
