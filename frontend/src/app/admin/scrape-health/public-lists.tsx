import type { ScrapeHealth } from "@/lib/fill-health";
import { systemName } from "@/lib/scrape-status";

import { count } from "../format";
import { SCRAPE_SECTIONS } from "../pages";
import { Panel } from "../panel";

export function PublicLists({ lists }: { lists: ScrapeHealth["lists"] }) {
  return (
    <Panel section={SCRAPE_SECTIONS.lists}>
      <ul className="grid gap-3 @3xl/main:grid-cols-2">
        {lists.map((list) => (
          <li
            key={list.source}
            className="rounded-control border-border-surface text-body flex items-baseline justify-between gap-3 border px-3.5 py-3"
          >
            <span className="text-ink font-medium">{systemName(list.source)}</span>
            <span className="text-ink-meta tabular-nums">
              <span className="text-ink font-medium">{count(list.jobs)}</span> open{" "}
              {list.jobs === 1 ? "job" : "jobs"}
            </span>
          </li>
        ))}
      </ul>
      <p className="text-note text-ink-muted mt-4">
        A job also found on a company&apos;s own board counts as the board&apos;s, not the
        list&apos;s.
      </p>
    </Panel>
  );
}
