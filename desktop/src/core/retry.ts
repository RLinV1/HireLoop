export const EVERY_MS = 10 * 60_000;

const RETRIES_MS = [60_000, 2 * 60_000, 5 * 60_000];

export function nextLook(failures: number): number {
  if (failures === 0) return EVERY_MS;
  return RETRIES_MS[Math.min(failures, RETRIES_MS.length) - 1];
}
