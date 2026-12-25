/**
 * Top Matches' list frame, shared by its rows (./top-matches-list.tsx)
 * and its skeleton (./top-matches.tsx). A plain module, since a server
 * component cannot read a value out of a "use client" file.
 *
 * THE LIST NEVER SCROLLS INSIDE THE PAGE (KAN-828), and it holds five rows,
 * so Home fits one screen on a computer (2026-12-25): View All opens the
 * rest on the Jobs page. It listed twelve, seven of them behind Show More.
 */
export const LIST = "mt-4 flex flex-col gap-2";

/** The heading's way onward, to the whole Best Match list on the Jobs page:
 *  under the saved preferences, as /jobs opens. "View All", as every Home section's is (./section-header.tsx). */
export const TOP_MATCHES_LINK = {
  href: "/jobs",
  text: "View All",
  label: "View all your matches on the Jobs page",
};
