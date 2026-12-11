/**
 * Release versions, compared as semantic versions (docs/releases.md). Pure:
 * the update check (./update-check.ts) and its test import it.
 */

/** "v1.2.3" or "1.2.3" to [1, 2, 3]; null for anything else (a pre-release too). */
export function parseVersion(text: string): [number, number, number] | null {
  const match = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(text.trim());
  if (!match) return null;
  return [Number(match[1]), Number(match[2]), Number(match[3])];
}

/** Whether `latest` is a newer release than `current`. False when either is unreadable. */
export function isNewer(latest: string, current: string): boolean {
  const a = parseVersion(latest);
  const b = parseVersion(current);
  if (!a || !b) return false;
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] > b[i];
  }
  return false;
}
