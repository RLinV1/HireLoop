// Whether a look at the server is due, for the looks the window coming to
// the front asks for (the tray's counts and the Swipe tab's switch).
// Switching windows often would otherwise call the server on every switch:
// a look within the last 30 seconds is enough, unless something changed
// since (a swipe, or a look that failed).

export const FRESH_MS = 30_000;

export class Freshness {
  private last: number | null = null;
  private changed = false;
  private readonly ms: number;

  constructor(ms = FRESH_MS) {
    this.ms = ms;
  }

  /** True when a look is due now; a yes counts as that look. */
  due(now: number): boolean {
    const age = this.last === null ? Infinity : now - this.last;
    // A clock set back (age below 0) looks again.
    if (!this.changed && age >= 0 && age < this.ms) return false;
    this.looked(now);
    return true;
  }

  /** A look happened another way, as at sign-in. */
  looked(now: number) {
    this.last = now;
    this.changed = false;
  }

  /** Something changed since the last look, so the next one is due. */
  markStale() {
    this.changed = true;
  }

  /** Signed out: the next look is due. */
  reset() {
    this.last = null;
    this.changed = false;
  }
}
