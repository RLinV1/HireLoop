/**
 * A stored address as a link: the address itself when it is a web one
 * (http or https), else null, so the page prints no link. For addresses the
 * API keeps and the page renders as `href`s (a tracker event's meeting
 * link, a saved account's sign-in page): the API checks them when they are
 * written, and this keeps a row written another way (an older check, an
 * email the tracker read) from ever becoming a `javascript:` link.
 * Pure, so `web-href.test.ts` runs it under Node.
 */
export function webHref(url: string | null | undefined): string | null {
  const value = url?.trim();
  if (!value) return null;
  try {
    const { protocol } = new URL(value);
    return protocol === "https:" || protocol === "http:" ? value : null;
  } catch {
    return null;
  }
}
