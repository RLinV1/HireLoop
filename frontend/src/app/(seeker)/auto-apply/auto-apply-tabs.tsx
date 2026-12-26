"use client";

import { usePathname } from "next/navigation";
import { use } from "react";

import { TabRow } from "@/components/ui/tab-row";
import type { TabLink } from "@/components/ui/tabs";
import { useAppMode } from "@/components/workit-app";

import { DocumentTabs } from "../resumes/document-tabs";
import { INFO_ROOT } from "./info/sections";

const ANSWERS = "/auto-apply/answers";
const DESKTOP = "/auto-apply/desktop";
const SWIPE = "/auto-apply/swipe";

const under = (pathname: string, path: string) =>
  pathname === path || pathname.startsWith(`${path}/`);

/**
 * Auto Apply's tabs (./layout.tsx), Documents' own (`ui/tabs.tsx`, ruled):
 * Queue and Desktop App, the section's pages. They
 * replaced the setup row, three cards over the queue that linked the same
 * pages (2026-11-10 to 2026-11-23), and the rail's Auto Apply Desktop row
 * (KAN-835): cards that looked alike read as three required steps, and a
 * download page is not a place a student works in.
 *
 * NO WRITTEN ANSWERS TAB. It was the third tab for a few hours on
 * 2026-11-23, with a count, and the user took it out: the queue is where a
 * student manages each job, a row's status says its questions wait, and
 * the notice over the queue leads to Written Answers (./up-next.tsx). That
 * page is a page under the queue, with its own Back, so the tabs are not
 * drawn on it.
 *
 * APPLICATION INFO IS A TAB OF DOCUMENTS (2026-12-26): a transcript, writing
 * samples and saved answers are papers an applicant keeps, and the user
 * looked for them there. Its address stays under /auto-apply, which the
 * extension opens, so this row gives way to Documents' tabs on it.
 *
 * IN WORKIT AUTO APPLY'S WINDOW (D36) Desktop App, the page that offers the
 * app, is gone. Queue still opens /auto-apply, where the app draws its own
 * queue once the page tells it where it is (`page`, lib/workit-app.ts).
 *
 * SWIPE IS AN EXPERIMENTAL TAB (2026-12-23): the phone apps' deck, after
 * Queue, only once the student ticks it on in Settings > Experimental
 * Features. Its page says how to turn it on when opened by its address.
 */
function tabs(inApp: boolean, swipe: boolean): TabLink[] {
  const queue: TabLink = { value: "queue", label: "Queue", href: "/auto-apply" };
  const deck: TabLink[] = swipe ? [{ value: "swipe", label: "Swipe", href: SWIPE }] : [];
  if (inApp) return [queue, ...deck];
  return [queue, ...deck, { value: "desktop", label: "Desktop App", href: DESKTOP }];
}

/** The tabs once the student's settings are read (./layout.tsx): Swipe
 *  joins them when the experimental deck is on. */
export function AutoApplyTabsWith({ swipe }: { swipe: Promise<boolean> }) {
  return <AutoApplyTabs swipe={use(swipe)} />;
}

export function AutoApplyTabs({ swipe = false }: { swipe?: boolean }) {
  const pathname = usePathname();
  const inApp = useAppMode() != null;
  const hidden = under(pathname, ANSWERS);
  const value = under(pathname, DESKTOP) ? "desktop" : under(pathname, SWIPE) ? "swipe" : "queue";

  if (hidden) return null;
  if (under(pathname, INFO_ROOT)) return <DocumentTabs view="info" className="mb-4" />;
  return <TabRow label="Auto Apply" value={value} className="mb-4" options={tabs(inApp, swipe)} />;
}
