export const ONE_ACTION_MS = 2 * 60 * 1000;

export function sentFiles<T extends { id: string; created_at: string }>(
  sent: T[],
  named: string | null,
  appliedOn: string | null,
): T[] {
  if (!appliedOn) return sent;
  const applied = Date.parse(appliedOn);
  const late = (file: T) => Date.parse(file.created_at) > applied + ONE_ACTION_MS;
  return sent
    .filter((file) => file.id === named || !late(file))
    .map((file) => (late(file) ? { ...file, created_at: appliedOn } : file));
}
