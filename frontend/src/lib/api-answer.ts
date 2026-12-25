import type { AuthenticatedAccount } from "./auth.ts";

/**
 * One call to the API, read without throwing. Pure, so the sign-in actions'
 * choices can be tested (api-answer.test.ts); the callers pass `apiFetch`.
 *
 * WHY. fetch rejects when the API is down or unreachable at API_URL, and
 * when a read passes the 10 s limit (./api-timeout.ts); `response.json()`
 * rejects on a body that is not JSON (a proxy's error page). Uncaught in a
 * server action, either one throws past the form: the student saw Next's
 * generic error, and a password sign-in that had already set the Supabase
 * session stayed half signed in. ./oauth-finish.ts met the same thing for
 * OAuth (2026-12-04); the password, signup and new-password actions caught
 * up on 2026-12-12.
 */

/** What the student reads when the API gave no answer. */
export const API_UNREACHABLE =
  "We couldn't reach the HireLoop server. Please try again in a moment.";

/** The call's response, or the Error it threw: the API gave no answer. */
export async function reach(call: () => Promise<Response>): Promise<Response | Error> {
  try {
    return await call();
  } catch (error) {
    return error instanceof Error ? error : new Error(String(error));
  }
}

/**
 * - `ok`: a 2xx with a JSON body.
 * - `refused`: the API answered with an error status; `body` is its JSON,
 *   or null.
 * - `unreachable`: no answer (`reach`), or a 2xx whose body would not read
 *   as JSON, which says the answer did not come from the API.
 */
export type ApiAnswer<T> =
  | { kind: "ok"; body: T }
  | { kind: "refused"; status: number; body: unknown }
  | { kind: "unreachable"; detail: string };

/** `reach`, with the body read as JSON. */
export async function readAnswer<T>(call: () => Promise<Response>): Promise<ApiAnswer<T>> {
  const response = await reach(call);
  if (response instanceof Error) return { kind: "unreachable", detail: response.message };
  if (!response.ok) {
    return {
      kind: "refused",
      status: response.status,
      body: await response.json().catch(() => null),
    };
  }
  try {
    return { kind: "ok", body: (await response.json()) as T };
  } catch (error) {
    return {
      kind: "unreachable",
      detail: `${response.status} body unreadable: ${error instanceof Error ? error.message : String(error)}`,
    };
  }
}

/**
 * Pulls a human-readable message out of a failed API response's body.
 * FastAPI's HTTPException serializes `detail` as a string (signup's
 * 409/501, /me's 401), but Pydantic validation failures (422) serialize it
 * as an array of error objects instead, and a refusal that also names a row
 * sends an object with its `message` (the duplicate resume 409s, KAN-267).
 * All three are handled here so callers don't have to know which shape
 * they got. ./auth.ts re-exports it.
 */
export function errorMessage(body: unknown): string {
  const detail = (body as { detail?: unknown } | null)?.detail;

  if (typeof detail === "string") return detail;
  if (Array.isArray(detail) && typeof detail[0]?.msg === "string") return detail[0].msg;
  const message = (detail as { message?: unknown } | null)?.message;
  if (typeof message === "string") return message;

  return "Something went wrong. Please try again.";
}

export type PasswordTokens = { access_token: string; refresh_token: string };

export function passwordTokens(
  answer: ApiAnswer<PasswordTokens>,
  invalid: string,
): { tokens: PasswordTokens } | { error: string; wrong: boolean } {
  switch (answer.kind) {
    case "ok": {
      const { access_token, refresh_token } = answer.body;
      return { tokens: { access_token, refresh_token } };
    }
    case "refused":
      return answer.status === 401 || answer.status === 422
        ? { error: invalid, wrong: true }
        : { error: errorMessage(answer.body), wrong: false };
    case "unreachable":
      return { error: API_UNREACHABLE, wrong: false };
  }
}

/**
 * A password sign-in's answer from GET /auth/me: the account when it is of
 * the type the form asked for, else the message to show. `invalid` stands
 * for a wrong type and a 401 alike, so the message never tells apart an
 * account that exists from one that doesn't. Every `error` here means the
 * caller signs the new session out.
 */
export function signInAccount(
  answer: ApiAnswer<AuthenticatedAccount | null>,
  accountType: unknown,
  invalid: string,
): { account: AuthenticatedAccount } | { error: string } {
  switch (answer.kind) {
    case "ok":
      return answer.body && answer.body.account_type === accountType
        ? { account: answer.body }
        : { error: invalid };
    case "refused":
      return { error: answer.status === 401 ? invalid : errorMessage(answer.body) };
    case "unreachable":
      return { error: API_UNREACHABLE };
  }
}
