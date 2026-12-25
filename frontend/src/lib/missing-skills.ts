export function askedIn(jobs: number, read: number): string {
  return `Asked for in ${jobs} of ${read} saved jobs`;
}

export function readNote(saved: number, read: number): string | null {
  const unread = saved - read;
  if (unread === 0) return null;
  if (read === 0)
    return saved === 1
      ? "Your saved job has no skills list yet, so there is nothing to count."
      : `None of your ${saved} saved jobs has a skills list yet, so there is nothing to count.`;
  return unread === 1
    ? `1 of your ${saved} saved jobs has no skills list yet, so it is not counted.`
    : `${unread} of your ${saved} saved jobs have no skills list yet, so they are not counted.`;
}
