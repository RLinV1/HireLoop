"use client";

import { usePathname } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";

import { readQueueCount } from "./auto-apply/actions";
import { readStageChanges, subscribeStageChanges } from "./jobs/shown-list";
import { RailCount } from "../../shared-ui/shell.tsx";

const noChanges = () => null;

/**
 * The count on the sidebar's Auto Apply row (2026-11-09): how many jobs wait
 * in the queue, queued and needs-you alike. It is the queue's one status
 * outside the Auto Apply page, on every page and in both of the Jobs page's
 * views, at no cost in layout: a right column beside the Jobs page's cards
 * was tried the same day and taken out (docs/auto_apply_in_jobs.md).
 *
 * The layout reads the count on the server (`initial`). A card's Auto Apply,
 * Save or Undo never reloads the page; each writes the tab's stage changes
 * (./jobs/shown-list, rememberStage), so the badge reads the count again
 * whenever those change after it was drawn. The extension finishes a job in
 * another tab, which writes no stage change here, so the badge also reads the
 * count when the page changes and when the applicant comes back to this tab.
 * A read that fails keeps the last count: a rejected one in a transition would
 * take the whole app down. Nothing shows at zero.
 */
export function QueueBadge({ initial }: { initial: number | null }) {
  const [count, setCount] = useState(initial);
  const [, startTransition] = useTransition();
  const changes = useSyncExternalStore(subscribeStageChanges, readStageChanges, noChanges);
  const pathname = usePathname();
  const seen = useRef({ changes, pathname });

  const refresh = useCallback(() => {
    startTransition(async () => {
      const next = await readQueueCount().catch(() => null);
      if (next !== null) setCount(next);
    });
  }, []);

  useEffect(() => {
    if (changes === seen.current.changes && pathname === seen.current.pathname) return;
    seen.current = { changes, pathname };
    refresh();
  }, [changes, pathname, refresh]);

  useEffect(() => {
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, [refresh]);

  if (!count) return null;
  return <RailCount count={count}>{count === 1 ? "job" : "jobs"} in the queue</RailCount>;
}
