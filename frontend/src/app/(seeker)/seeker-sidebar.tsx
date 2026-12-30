"use client";

import { ConfettiIcon, QuestionIcon } from "@phosphor-icons/react/ssr";
import { useState, type ReactNode } from "react";

import { AppSidebar, type SidebarNavGroup } from "@/components/app-sidebar";
import { useSidebar } from "@/components/shadcn/sidebar";

import { seekerRail } from "../../shared-ui/shell.tsx";

import { CALENDAR_LIVE } from "./calendar/live";
import { INBOX_LIVE } from "./inbox/live";
import { WhatsNewDialog } from "./whats-new";

/**
 * The seeker shell's left panel, the rail (see RAIL in
 * @/components/app-sidebar): the hunt itself, the sections a job seeker
 * moves between all through a search, Home first as the home, with no
 * caption over them. These used to be tabs in the top bar.
 *
 * Nothing about the app rather than the work lives here, but for What's New
 * and Help at the foot of the phone's sheet: the bar has no room for their
 * icons there, and the user does not want them in the account menu
 * (2026-12-30). Settings and Sign Out were a second group, General, under
 * this one; they moved to the menu the bar's photo opens (SeekerAccount in ./account-status.tsx), where
 * people look for them, so the panel holds only the search and each of
 * those has one home. There is no Sign In anywhere in the shell: it only
 * renders for someone signed in, and the layout sends anyone else to
 * /login.
 *
 * There is no Search row. /search is where the Jobs page's field lands a
 * query, and a row beside that field would be a second, contradictory way to
 * reach it; Jobs is lit there (`also`, KAN-917).
 *
 * Auto Apply sits between Jobs and Applications, in the order the work goes:
 * find the jobs, apply to them, track what was sent. It carries the queue's
 * count (./queue-badge.tsx, 2026-11-09), the queue's one status outside its
 * page; the Inbox's count was taken out as out of place, but a queue's is a
 * count of work waiting on the seeker's own pipeline. The desktop app's
 * download page is /download,
 * not a row: it was the Auto Apply Desktop row right under this one
 * (KAN-835), a page read one time among the places a student works in.
 *
 * Applications' glyph is ListChecks, what the page is for (tracking what was
 * sent), not how it is laid out. It was SquareKanban, the board's shape, and
 * went stale when the list replaced the board (KAN-256, KAN-317). Not
 * ClipboardList: a framed page with lines, it read as FileText, the next
 * row down.
 *
 * Inbox and Calendar sit after Documents (KAN-426): they hold
 * what comes back once applications are out, replies and dated events, so
 * the tools for applying come first and the follow-up after them.
 * Calendar's glyph is CalendarDots, not CalendarBlank: the plain calendar is
 * the Interviewing stage's glyph (../stage-colors.ts), and a nav row wearing
 * it would read as a stage.
 *
 * Profile has no row: Home shows it with an Edit button, and the account
 * menu opens it. It was a row until 2026-12-25, when the user asked for it
 * on Home instead; Home is lit there (`also`).
 *
 * Documents sits right after the Tracker, beside the work it feeds: every
 * application goes out with a resume, and every resume is made from the
 * experiences. It is one row for its two tabs, Resumes (/resumes, with
 * the resume editor under it) and Cover Letters (/cover-letters), lit on
 * each (`also`). Jobs is one row for Jobs and Companies in the same way.
 * Experiences is its own row under Documents: it was a tab there for a day
 * (2026-12-25), and the user asked for the row back (2026-12-26).
 *
 * The rows themselves are `seekerRail` in ../../shared-ui/shell.tsx, so
 * HireLoop Auto Apply's window draws the same rail (KAN-944, D36).
 *
 * One set of names (2026-11-05): Tracker and Documents
 * on the rail and on the phone's sheet alike. They were the rail's
 * short names, beside "Applications Tracker", "Resumes & Experiences" and
 * "My Profile" on the sheet, and the user found two names for one section
 * confusing. The bar's title, page titles, Back links and breadcrumbs use
 * the same names.
 */
const GROUPS: SidebarNavGroup[] = seekerRail({ inbox: INBOX_LIVE, calendar: CALENDAR_LIVE });

/**
 * The seeker's rail. It had a Setup ring at its foot (the profile strength
 * card: upload a resume, add a photo), removed on 2026-11-30 at the team's
 * call. A student with no resume is still sent to upload one where it matters,
 * by the Jobs page's bank prompt (./jobs/bank-prompt.tsx).
 */
export function SeekerSidebar({
  queueBadge,
}: {
  /** The Auto Apply row's count (./queue-badge.tsx), streamed in by the
   *  layout, which reads the queue. */
  queueBadge?: ReactNode;
}) {
  const { isMobile } = useSidebar();
  const [newsOpen, setNewsOpen] = useState(false);
  const groups = GROUPS.map((group) => ({
    ...group,
    items: group.items.map((item) =>
      "href" in item && item.href === "/auto-apply" ? { ...item, badge: queueBadge } : item,
    ),
  }));
  return (
    <>
      <AppSidebar
        groups={groups}
        footer={
          isMobile
            ? [
                { label: "What's New", Icon: ConfettiIcon, action: () => setNewsOpen(true) },
                { label: "Help", Icon: QuestionIcon, href: "/help" },
              ]
            : undefined
        }
        label="Job Search Sections"
        variant="rail"
        home="/home"
      />
      <WhatsNewDialog open={newsOpen} onOpenChange={setNewsOpen} />
    </>
  );
}
