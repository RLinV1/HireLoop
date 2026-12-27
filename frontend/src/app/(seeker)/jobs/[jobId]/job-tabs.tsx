"use client";

import { usePathname } from "next/navigation";
import { useRef, type ReactNode } from "react";

import { useShallowParams } from "@/components/shallow-routing";
import { TabLinks } from "@/components/ui/tabs";
import { useEdgeFade } from "@/components/ui/use-edge-fade";

/**
 * A job's Overview, ATS Score, Connections and Company (KAN-519, after Simplify's job page), in ?tab= as
 * the application page's tabs are (../../applications/[jobId]/tab-panes.tsx,
 * which says why): they move in place, since the server drew both panes. They
 * keep the rest of the query, so on the split view's /jobs a tab keeps the
 * list's filters. They are tabs (`TabLinks`, KAN-766), not the switcher
 * they were: they move between two different panes, not two looks of one.
 */
const TABS = [
  { value: "overview", label: "Overview" },
  { value: "ats", label: "ATS Score" },
  { value: "connections", label: "Connections" },
  { value: "company", label: "Company" },
] as const;

type JobTab = (typeof TABS)[number]["value"];

function useJobTab(shown: readonly JobTab[]): JobTab {
  const asked = useShallowParams().get("tab");
  return shown.find((tab) => tab === asked) ?? "overview";
}

/** The tabs, on the job panel's rule under its header (`JobPanel`'s `tabs`),
 *  the open tab's underline on the rule, right over the pane they switch.
 *  They sat in the action bar beside Back until KAN-1029 (2026-12-05): Back
 *  leaves the page and the tabs stay on it, yet 10px apart they read as one
 *  row of three choices, and the tabs floated 35px above the panel they
 *  change. */
export function JobTabs({
  shown = ["overview", "ats", "connections", "company"],
}: {
  /** The tabs with something to show. */
  shown?: readonly JobTab[];
}) {
  const open = useJobTab(shown);
  const params = useShallowParams();
  const path = usePathname();
  const row = useRef<HTMLDivElement>(null);
  const maskImage = useEdgeFade(row);
  const href = (tab: JobTab) => {
    const query = new URLSearchParams(params);
    if (tab === "overview") query.delete("tab");
    else query.set("tab", tab);
    return query.size ? `${path}?${query}` : path;
  };
  return (
    <div
      ref={row}
      style={{ maskImage }}
      className="-mx-1 -mt-1 [scrollbar-width:none] overflow-x-auto overflow-y-hidden px-1 pt-1"
    >
      <TabLinks
        shallow
        ruled
        label="Job Tabs"
        value={open}
        options={TABS.filter((tab) => shown.includes(tab.value)).map((tab) => ({
          ...tab,
          href: href(tab.value),
        }))}
      />
    </div>
  );
}

/** The pane for the tab shown, of those the server drew. A tab with nothing
 *  to show has no pane, so its address opens the Overview. The ATS score
 *  stays mounted while hidden, so moving between tabs keeps a score the
 *  student asked for. */
export function JobTabPanes({
  overview,
  ats,
  connections,
  company,
}: {
  overview: ReactNode;
  ats: ReactNode;
  connections: ReactNode;
  company: ReactNode;
}) {
  const panes = { overview, ats, connections, company };
  const open = useJobTab(TABS.map((tab) => tab.value).filter((tab) => panes[tab]));
  return (
    <>
      {open !== "ats" && panes[open]}
      {ats && <div hidden={open !== "ats"}>{ats}</div>}
    </>
  );
}
