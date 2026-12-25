// What the app's background check says, from two looks at the
// website's queue counts: the counts its tray menu shows, and whether to tell
// the applicant that jobs need them. A notification goes out only when the
// number that need them goes up, so a job that keeps needing them isn't
// announced again on every check. When a look fails, the menu says so
// (and when the counts it still shows are from) until a look works again.

export interface Counts {
  queued: number;
  needsYou: number;
}

export function parseCounts(value: unknown): Counts | null {
  if (typeof value !== "object" || value === null) return null;
  const { queued, needs_you: needsYou } = value as Record<string, unknown>;
  const count = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0;
  return count(queued) && count(needsYou) ? { queued, needsYou } : null;
}

/** The notification for this check, or null. `before` is null on the first check after sign-in: nothing is announced then. */
export function alertFor(before: Counts | null, now: Counts): { title: string; body: string } | null {
  if (!before || now.needsYou <= before.needsYou) return null;
  const n = now.needsYou;
  return {
    title: n === 1 ? "An application needs you" : `${n} applications need you`,
    body: "Auto Apply stopped at a question only you can answer. Open Auto Apply to finish it.",
  };
}

/** The tray menu's summary line. */
export function summary(c: Counts | null): string {
  if (!c) return "Checking your queue…";
  const queue = c.queued === 1 ? "1 job in your queue" : `${c.queued} jobs in your queue`;
  return c.needsYou ? `${queue} · ${c.needsYou} need you` : queue;
}

/** Why the last look failed: the server didn't answer, or answered with an error. */
export type CheckFailure = "unreachable" | "error";

/**
 * The tray's line when the last look failed, or null when it worked.
 * `lastGood` is when a look last worked (null for none since sign-in), and
 * `time` writes it for the menu.
 */
export function failureLine(failure: CheckFailure | null, lastGood: number | null, time: (ms: number) => string) {
  if (!failure) return null;
  const what = failure === "unreachable" ? "Couldn't reach your server" : "Couldn't check your queue";
  return lastGood === null ? what : `${what} · last checked ${time(lastGood)}`;
}

/**
 * The tray menu's status lines: the counts, then what went wrong if the
 * last look failed. With no counts yet and a failed look, only the failure
 * shows, never "Checking your queue…".
 */
export function statusLines(
  counts: Counts | null,
  failure: CheckFailure | null,
  lastGood: number | null,
  time: (ms: number) => string,
): string[] {
  const failed = failureLine(failure, lastGood, time);
  if (!failed) return [summary(counts)];
  return counts ? [summary(counts), failed] : [failed];
}
