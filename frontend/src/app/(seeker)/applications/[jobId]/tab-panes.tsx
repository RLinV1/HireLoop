"use client";

import type { ReactNode } from "react";

import { useShallowParams } from "@/components/shallow-routing";
import { TabRow } from "@/components/ui/tab-row";

import { INBOX_LIVE } from "../../inbox/live";

/**
 * The application page's tabs (./page.tsx), kept in ?tab= so a tab can be
 * linked to and survives a reload: Progress (the home, with no ?tab=),
 * Events, Answers, Interview Prep while interviewing, Emails, Job
 * Description and Connections. Emails is hidden while the Inbox is archived
 * (KAN-428). A ?tab= the page doesn't have opens Progress.
 *
 * They sit between the job's header and the status line (Raymond's call,
 * 2026-12-31); beside Back until then, where seven would not fit.
 *
 * THE TABS MOVE IN PLACE (`shallow`, components/shallow-routing.tsx). The
 * server draws every pane once and hands them to TabPanes, which shows the
 * one the query names. A tab was a link to the server: each click drew the
 * whole page again, the scored tracker read and the job's five reads with
 * it, for content the page already held, and the pane trailed the thumb by
 * that round trip (docs/motion.md: a choice the page can already draw never
 * waits on the server).
 *
 * Both read the tab with useShallowParams, so the underline and the pane
 * follow the same query, Back and Forward included.
 */
const LABELS = {
  progress: "Progress",
  events: "Events",
  answers: "Answers",
  prep: "Interview Prep",
  emails: "Emails",
  job: "Job Description",
  connections: "Connections",
};
type Tab = keyof typeof LABELS;
const TABS = Object.keys(LABELS) as Tab[];

function useTabs(prep: boolean) {
  const asked = useShallowParams().get("tab");
  const tabs = TABS.filter((tab) => (tab !== "prep" || prep) && (tab !== "emails" || INBOX_LIVE));
  return { tabs, tab: tabs.find((tab) => tab === asked) ?? "progress" };
}

/** `base` is the page's own address, with no query. */
export function ApplicationTabs({ base, prep }: { base: string; prep: boolean }) {
  const { tabs, tab } = useTabs(prep);
  return (
    <TabRow
      shallow
      className="mt-5"
      label="Application Tabs"
      value={tab}
      options={tabs.map((value) => ({
        value,
        label: LABELS[value],
        href: value === "progress" ? base : `${base}?tab=${value}`,
      }))}
    />
  );
}

/** The pane for the tab shown, of those the server drew. */
export function TabPanes(panes: Record<Tab, ReactNode>) {
  return panes[useTabs(panes.prep !== null).tab];
}
