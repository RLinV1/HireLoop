export function continueLinkOf(applyUrl: string | null | undefined, open: boolean | undefined) {
  if (!open || !applyUrl) return null;
  try {
    const { protocol } = new URL(applyUrl);
    return protocol === "https:" || protocol === "http:" ? applyUrl : null;
  } catch {
    return null;
  }
}
