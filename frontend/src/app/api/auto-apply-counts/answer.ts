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

/** `apiStatus` is null when the API couldn't be reached; `applications` is its JSON body. */
export function countsAnswer(apiStatus: number | null, applications: unknown): CountsAnswer {
  if (apiStatus === 401) return SIGNED_OUT;
  if (apiStatus === null || apiStatus < 200 || apiStatus >= 300 || !Array.isArray(applications)) {
    return UNREADABLE;
  }
  let needsYou = 0;
  let queued = 0;
  for (const application of applications) {
    const stage: unknown = (application as { stage?: unknown } | null)?.stage;
    if (stage === "needs_you") needsYou++;
    else if (stage === "queued") queued++;
  }
  return { status: 200, body: { queued, needs_you: needsYou } };
}
