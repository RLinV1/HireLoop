export type UnsavedEntry = {
  staged: boolean;
  save?: () => Promise<string | null>;
  reset?: () => void;
};

export async function saveEntries(entries: Iterable<UnsavedEntry>): Promise<string | null> {
  const errors = new Set<string>();
  for (const { save } of [...entries]) {
    const error = await save?.().catch(() => "Could not reach the server.");
    if (error) errors.add(error);
  }
  return [...errors].join(" ") || null;
}

export function resetEntries(entries: Iterable<UnsavedEntry>) {
  for (const { reset } of [...entries]) reset?.();
}
