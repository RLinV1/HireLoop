import type { ReactNode } from "react";

import { TabLinks } from "@/components/ui/tabs";
import { PAGE_SEARCH } from "@/components/ui/search-field";

export type ResumesView = "resumes" | "cover-letters" | "experiences";

/**
 * The header of Documents' three tabs (/resumes, /cover-letters and
 * /experiences): a row of tabs over the view's search on the left and its
 * actions on the right. On a phone the
 * search takes a line of its own. The section's title is in the top bar
 * (../bar-title.tsx). The tabs are plain links between two routes, not a
 * shallow move, since each reads its own data on the server.
 *
 * Resumes and Experiences were two pages until KAN-249, then two views of
 * one page behind a switcher (Resumes & Experiences) until KAN-766, then a
 * sidebar row of its own until 2026-12-25, when the user asked for a shorter
 * sidebar.
 */
export function ResumesHeader({
  view,
  search,
  action,
}: {
  view: ResumesView;
  search?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <header className="flex flex-col gap-4">
      <TabLinks
        ruled
        label="Documents"
        value={view}
        options={[
          { value: "resumes", label: "Resumes", href: "/resumes" },
          { value: "cover-letters", label: "Cover Letters", href: "/cover-letters" },
          { value: "experiences", label: "Experiences", href: "/experiences" },
        ]}
      />
      {(search || action) && (
        <div className="flex flex-wrap items-center gap-3">
          {search}
          {action && (
            <div className="ml-auto flex flex-wrap items-center justify-end gap-3">{action}</div>
          )}
        </div>
      )}
    </header>
  );
}

/** The width of a search in this header: every page's (`PAGE_SEARCH`). */
export const RESUMES_SEARCH = PAGE_SEARCH;
