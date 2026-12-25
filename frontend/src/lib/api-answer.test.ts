import assert from "node:assert/strict";
import test from "node:test";

import type { AuthenticatedAccount } from "./auth.ts";
import {
  API_UNREACHABLE,
  passwordTokens,
  readAnswer,
  reach,
  signInAccount,
  type ApiAnswer,
  type PasswordTokens,
} from "./api-answer.ts";

const ACCOUNT: AuthenticatedAccount = {
  id: "u1",
  email: "a@example.com",
  full_name: "A B",
  account_type: "applicant",
  onboarding_completed: true,
  company_id: null,
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });

test("reach hands back the response, or the error a failed fetch threw", async () => {
  const ok = json({});
  assert.equal(await reach(async () => ok), ok);
  const down = await reach(async () => {
    throw new TypeError("fetch failed");
  });
  assert.ok(down instanceof Error);
  assert.equal(down.message, "fetch failed");
  const odd = await reach(async () => {
    throw "not an error";
  });
  assert.ok(odd instanceof Error);
});

test("readAnswer reads a JSON body on success", async () => {
  assert.deepEqual(await readAnswer(async () => json(ACCOUNT)), { kind: "ok", body: ACCOUNT });
});

test("readAnswer keeps a refusal's status and body", async () => {
  assert.deepEqual(await readAnswer(async () => json({ detail: "Nope" }, 403)), {
    kind: "refused",
    status: 403,
    body: { detail: "Nope" },
  });
  assert.deepEqual(await readAnswer(async () => new Response("Bad Gateway", { status: 502 })), {
    kind: "refused",
    status: 502,
    body: null,
  });
});

test("readAnswer turns a call that got no answer into unreachable, not a throw", async () => {
  // The API down, or past the 10 s read limit (lib/api-timeout.ts).
  const answer = await readAnswer(async () => {
    throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
  });
  assert.equal(answer.kind, "unreachable");
});

test("readAnswer turns a success that is not JSON into unreachable, not a throw", async () => {
  const answer = await readAnswer(async () => new Response("<html>proxy</html>", { status: 200 }));
  assert.equal(answer.kind, "unreachable");
});

test("signInAccount lets the right account in", () => {
  assert.deepEqual(signInAccount({ kind: "ok", body: ACCOUNT }, "applicant", "Invalid."), {
    account: ACCOUNT,
  });
});

test("signInAccount refuses the wrong account type as a bad sign-in", () => {
  assert.deepEqual(signInAccount({ kind: "ok", body: ACCOUNT }, "company", "Invalid."), {
    error: "Invalid.",
  });
});

test("signInAccount refuses a 401 as a bad sign-in, and names any other refusal", () => {
  const unauthorized: ApiAnswer<AuthenticatedAccount> = {
    kind: "refused",
    status: 401,
    body: { detail: "Token expired" },
  };
  assert.deepEqual(signInAccount(unauthorized, "applicant", "Invalid."), { error: "Invalid." });
  const refused: ApiAnswer<AuthenticatedAccount> = {
    kind: "refused",
    status: 500,
    body: { detail: "Database is down" },
  };
  assert.deepEqual(signInAccount(refused, "applicant", "Invalid."), {
    error: "Database is down",
  });
});

test("signInAccount says the server could not be reached when it gave no answer", () => {
  assert.deepEqual(
    signInAccount({ kind: "unreachable", detail: "fetch failed" }, "applicant", "Invalid."),
    { error: API_UNREACHABLE },
  );
});

test("signInAccount takes a null body as no account", () => {
  assert.deepEqual(signInAccount({ kind: "ok", body: null }, "applicant", "Invalid."), {
    error: "Invalid.",
  });
});

const TOKENS: PasswordTokens = { access_token: "access", refresh_token: "refresh" };

test("passwordTokens hands back the tokens of a password the API took", () => {
  assert.deepEqual(passwordTokens({ kind: "ok", body: TOKENS }, "Invalid."), { tokens: TOKENS });
});

test("passwordTokens says the same for a wrong password and a malformed one", () => {
  for (const status of [401, 422]) {
    assert.deepEqual(
      passwordTokens({ kind: "refused", status, body: { detail: "Other words" } }, "Invalid."),
      { error: "Invalid.", wrong: true },
    );
  }
});

test("passwordTokens passes on the wait after too many tries", () => {
  const detail = "Too many tries. Wait 15 minutes and try again.";
  assert.deepEqual(passwordTokens({ kind: "refused", status: 429, body: { detail } }, "Invalid."), {
    error: detail,
    wrong: false,
  });
});

test("passwordTokens says the server could not be reached when it gave no answer", () => {
  assert.deepEqual(passwordTokens({ kind: "unreachable", detail: "fetch failed" }, "Invalid."), {
    error: API_UNREACHABLE,
    wrong: false,
  });
});
