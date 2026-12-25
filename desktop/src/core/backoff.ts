// When the tray looks next. Every ten minutes while looks work; after a look
// couldn't reach the server, sooner (1, 2, then 5 minutes, and 5 minutes from then on), so the
// "Couldn't reach your server" line goes soon after the network is back,
// even with the window left in the background. One look that works goes
// back to ten minutes.

export const EVERY_MS = 10 * 60 * 1000;
const MINUTE = 60 * 1000;
export const RETRY_MS = [1 * MINUTE, 2 * MINUTE, 5 * MINUTE] as const;

/** The wait before the next look, after `failures` looks in a row couldn't reach the server (0 when the last one worked). */
export function nextLookIn(failures: number): number {
  if (!Number.isFinite(failures) || failures < 1) return EVERY_MS;
  return RETRY_MS[Math.min(Math.floor(failures), RETRY_MS.length) - 1];
}
