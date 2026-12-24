const TYPICAL_MS = 20_000;
const CEILING = 95;

export function estimatedPercent(elapsedMs: number): number {
  return Math.floor(CEILING * (1 - Math.exp(-Math.max(0, elapsedMs) / TYPICAL_MS)));
}
