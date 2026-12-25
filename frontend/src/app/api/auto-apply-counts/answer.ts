/**
 * GET /api/auto-apply-counts's answer (./route.ts), from what the API said
 * about the queue. Pure so a test can call it.
 *
 * - The API refused the token (401): signed out, as with no session, so the
 *   desktop tray says Signed out instead of "Couldn't check your queue".
 * - Any other failure: 502 with a fixed sentence. The API's own message is
 *   never passed on.
 * - Otherwise only the two counts: no job, company or id.
 */
export type CountsAnswer =
  | { status: 200; body: { queued: number; needs_you: number } }
  | { status: 401 | 502; body: { error: string } };

export const SIGNED_OUT: CountsAnswer = { status: 401, body: { error: "Signed out." } };
const UNREADABLE: CountsAnswer = { status: 502, body: { error: "Couldn't read the queue." } };

/** `apiStatus` is null when the API couldn't be reached; `counts` is its JSON body. */
export function countsAnswer(apiStatus: number | null, counts: unknown): CountsAnswer {
  if (apiStatus === 401) return SIGNED_OUT;
  if (apiStatus === null || apiStatus < 200 || apiStatus >= 300) return UNREADABLE;
  const { queued, needs_you } = (counts ?? {}) as { queued?: unknown; needs_you?: unknown };
  if (typeof queued !== "number" || typeof needs_you !== "number") return UNREADABLE;
  return { status: 200, body: { queued, needs_you } };
}
