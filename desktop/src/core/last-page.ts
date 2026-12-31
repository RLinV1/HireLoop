const PAGE =
  /^\/(home|jobs|applications|auto-apply|calendar|companies|cover-letters|experiences|help|inbox|profile|resumes|search|settings)(\/[\w.~%:-]+)*$/;

export function parseLastPage(value: unknown): string | null {
  if (typeof value !== "string" || value.length > 300 || !PAGE.test(value)) return null;
  return value.split("/").some((part) => part === "." || part === ".." || part === "gmail-finish") ? null : value;
}
