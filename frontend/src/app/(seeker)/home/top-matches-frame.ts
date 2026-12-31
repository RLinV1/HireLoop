/**
 * Top Matches' list frame, shared by its rows (./top-matches-list.tsx)
 * and its skeleton (./top-matches.tsx). A plain module, since a server
 * component cannot read a value out of a "use client" file.
 *
 * THE LIST NEVER SCROLLS INSIDE THE PAGE (KAN-828), and it holds five rows,
 * so Activity stays near (2026-12-25): View All opens the
 * rest on the Jobs page. It listed twelve, seven of them behind Show More.
 *
 * A TALLER WINDOW IS FILLED (2026-12-26): five rows left a band of empty
 * page under them. Beside the profile (from @4xl/main) a sixth to eighth
 * row show once the window is tall enough for each (a row and its gap
 * are 104px) over Activity. A row there is at least 96px (Raymond, 2026-12-31: both
 * cards read too short at 64px), and the rows share what height is left, up to 112px each.
 */
export const LIST = "mt-4 flex flex-1 flex-col gap-2";

const TALLER = [
  "hidden [@media(min-height:1324px)]:@4xl/main:flex",
  "hidden [@media(min-height:1428px)]:@4xl/main:flex",
  "hidden [@media(min-height:1532px)]:@4xl/main:flex",
];

export function rowClasses(index: number): string {
  return `@4xl/main:max-h-28 @4xl/main:min-h-24 @4xl/main:flex-1 ${TALLER[index - 5] ?? "flex"}`;
}

/** The heading's way onward, to the whole Best Match list on the Jobs page:
 *  under the saved preferences, as /jobs opens. "View All", as every Home section's is (./section-header.tsx). */
export const TOP_MATCHES_LINK = {
  href: "/jobs",
  text: "View All",
  label: "View all your matches on the Jobs page",
};
