"use client";

import {
  startTransition,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  useTransition,
} from "react";

import { Button } from "@/components/ui/button";
import { companyList } from "@/lib/companies";

import { keep, keepSnapshot, readKept, readSnapshot, subscribe } from "./feed-pages";
import { leavesFeed, onFeed, stagesNow, withoutHidden } from "./feed-stages";
import { PAGE_SIZE } from "./filter-query";
import type { ApplicationStage } from "../auto-apply/actions";
import { ListingCard } from "./listing-card";
import { useHydrated } from "../local-time";
import { nextPage, type ListSource } from "./list-pages";
import { oneCardEach, openingsKey, openingsLeft } from "./openings";
import type { JobListing } from "./listings";
import {
  readHidden,
  readStageChanges,
  rememberList,
  subscribeHidden,
  subscribeStageChanges,
} from "./shown-list";

/**
 * The feed's cards on /jobs and /search, and its Load More (KAN-171). The
 * server draws the first page (PAGE_SIZE roles) and hands it here with
 * `more`, whether the API has anything past it; Load More asks for the next
 * page with the query the page was drawn with (`query`: its filters and
 * /search's words), and adds it below. A button, not page numbers, as the
 * team chose: a seeker scrolling a feed wants the next roles under the ones
 * they have read, not a different screen of them.
 *
 * THE LOADED PAGES OUTLIVE THE LIST ON A RETURN (./feed-pages): Back from a
 * job posting's page finds the list as long as it was, so ../scroll-memory.tsx
 * can put the seeker back where they were in it; without them the place it
 * returned to didn't exist yet. Any other arrival starts at the first page,
 * and a new filter or search does too. They expire after KEPT_FOR, since
 * roles close and an hour-old page would show them still open. The server's
 * first page is always fresh; a kept role it now holds is not shown twice.
 *
 * A role already on the list is not added twice. Pages are counted by offset,
 * so an import landing between two loads can shift one role into the next
 * page, and it would otherwise show twice.
 *
 * `source` picks what Load More asks: the plain feed, or the Best Match
 * order's scored jobs (KAN-231, KAN-288). Their `query` strings differ (the
 * page adds `sort=match`), so kept pages never cross from one to the other.
 *
 * THE FIRST PAGE IS KEPT TOO (KAN-287), as a snapshot the feed's Suspense
 * fallback draws on the next visit (./feed-fallback), so the list paints at
 * once instead of a skeleton. Cards the fallback already drew don't rise in
 * a second time when this list replaces them.
 *
 * After a load, focus moves to the first new role's title, where the button
 * was, so a keyboard carries on reading down the list instead of starting
 * over at the top when the button leaves. A live region says how many came.
 *
 * A JOB MARKED APPLIED FROM A CARD LEAVES THE LIST HERE (KAN-290 review), not
 * by a refresh: a refresh redraws only the server's first page, so a job from
 * a Load More page stayed listed. The API leaves an applied job out of every
 * later page, so everything past it moves up one: the kept offset drops by
 * one too, or the next Load More would skip a role. The offset is kept even
 * with no page loaded yet. Focus moves to the next role's title, as the card
 * and its Apply Now are gone.
 *
 * A SAVED JOB LEAVES THE LIST TOO (KAN-217): saved and applied jobs live on
 * the Tracker, and the API leaves them out of every page
 * (./feed-stages). The list lays the seeker's changes since `drawnAt` over
 * the stages it was drawn with, so a Save takes its card off at once, its
 * toast's Undo puts it back where it was, and a Back to a list Next kept
 * shows a job saved since as gone. Load More asks from the offset less every
 * job that has left: more than the API moved up at worst, and a role it
 * sends twice is dropped by id.
 *
 * SEVERAL OPENINGS OF ONE JOB ARE ONE CARD (#729, ./openings): the first one
 * met, with "4 Openings" to pick another, and the rest are left out of the
 * drawing only. The offset, the kept pages and the rail's list still hold
 * every posting the API handed over, so Load More asks from where it did, and
 * when the card's opening leaves (saved, applied), the next one loaded takes
 * its place.
 */
/** Cards drawn before the rest on a client arrival: more than a tall
 *  screen holds (a desktop card is about 250px). */
const FIRST_DRAW = 8;

export function FeedList({
  initial,
  more: initialMore,
  query,
  stages,
  tailored,
  canMarkApplied,
  source = "feed",
  drawnAt,
}: {
  initial: JobListing[];
  more: boolean;
  query: string;
  /** The seeker's applications by job id, read once with the first page; a
   *  Load More page's cards look theirs up here too. */
  stages: Record<string, ApplicationStage>;
  /** The job ids the seeker has a tailored resume for, read the same way. */
  tailored: string[];
  /** An applicant account, which a card's Apply Now may ask "Did You Apply?". */
  canMarkApplied: boolean;
  source?: ListSource;
  /** When the server drew the first page and `stages` (ms since the epoch). */
  drawnAt: number;
}) {
  // The server renders the first page alone; the browser adds the kept
  // pages, if this list has any, as it hydrates.
  const stored = useSyncExternalStore(subscribe, readKept, () => null);
  const mine = stored?.query === query ? stored : null;
  // First-page roles marked applied here, gone until the server's next draw
  // leaves them out itself.
  const [applied, setApplied] = useState<ReadonlySet<string>>(new Set());
  // Each job's stage as of now: the server's, with the seeker's changes since.
  const changes = useSyncExternalStore(subscribeStageChanges, readStageChanges, () => null);
  const now = stagesNow(stages, changes, drawnAt);
  const hidden = useSyncExternalStore(subscribeHidden, readHidden, () => null);
  const hiddenNow = companyList(query) ? null : hidden;
  const handedFirst = initial.filter((job) => !applied.has(job.id));
  const first = withoutHidden(onFeed(handedFirst, now), hiddenNow);
  const firstPage = new Set(initial.map((job) => job.id));
  const handedLoaded = (mine?.jobs ?? []).filter((job) => !firstPage.has(job.id));
  const loaded = withoutHidden(onFeed(handedLoaded, now), hiddenNow);
  // How many roles the API has handed over, the next page's offset. Counted
  // before dropping repeats, so a repeat doesn't shift the next page back.
  const offset = mine?.offset ?? initial.length;
  const more = mine ? mine.more : initialMore;
  // One card for each job's openings, the first met, across every page.
  const drawn = new Set<string>();
  const firstCards = oneCardEach(first, drawn);
  const loadedCards = oneCardEach(loaded, drawn);
  const offFeed = (id: string) => applied.has(id) || leavesFeed(now[id]);
  const [error, setError] = useState<string | null>(null);
  const [said, setSaid] = useState("");
  const [pending, start] = useTransition();
  // The first role of the last page loaded, to move focus to.
  const [focusId, setFocusId] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);
  const tailoredIds = new Set(tailored);
  // Whether the fallback drew this list's cards from the snapshot: then they
  // are already on screen, and rising in again would flicker. Read once,
  // and never while hydrating a server render: the server has no snapshot,
  // so the browser's first render must say false as well, or the cards'
  // class and style differ and React warns of a hydration mismatch
  // (2026-11-10). A fallback only draws from the snapshot on a client
  // navigation, where `hydrated` is true at once.
  const hydrated = useHydrated();
  const [fromSnapshot] = useState(() => hydrated && readSnapshot()?.query === query);
  // THE FIRST SCREENFUL FIRST, ON A CLIENT ARRIVAL (2026-12-12). Opening the
  // Jobs page from the rail drew all PAGE_SIZE cards before the page could
  // show, and that render was most of the wait: about 600ms with the CPU
  // slowed 4x, after the list had already arrived (docs/sessions/
  // 2026-12-12-faster-jobs-page.md). So a list that mounts in the browser
  // draws FIRST_DRAW cards, the screenful the seeker sees, and the rest in a
  // transition right after, which React can pause for a click. Not while
  // hydrating, where the server's HTML already holds every card and the
  // first render must match it; not when the fallback drew the cards from a
  // snapshot, or when kept pages come back on a return: then the list is
  // already that long on screen, and ScrollMemory may be restoring a place
  // far down it.
  const [whole, setWhole] = useState(() => !hydrated || fromSnapshot || mine !== null);
  useEffect(() => {
    if (!whole) startTransition(() => setWhole(true));
  }, [whole]);

  const firstIds = first.map((job) => job.id).join();
  useEffect(() => {
    keepSnapshot({ query, jobs: first, stages: now, tailored, canMarkApplied, source });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- when the first page shown changes
  }, [firstIds, query]);

  // The roles as shown, for the rail beside a job's page (./shown-list).
  // Keyed by their ids: `first` and `loaded` are new arrays every render.
  const shownIds = [...first, ...loaded].map((job) => job.id).join();
  useEffect(() => {
    rememberList({ query, source, jobs: [...first, ...loaded], offset, more, stages: now });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- when the roles shown change
  }, [shownIds, query, source, offset, more]);

  useEffect(() => {
    if (!focusId) return;
    list.current
      ?.querySelector<HTMLAnchorElement>(`[data-job-id="${CSS.escape(focusId)}"] h3 a`)
      ?.focus();
  }, [focusId]);

  function markedApplied(job: JobListing) {
    const shown = [...firstCards, ...loadedCards];
    const at = shown.findIndex((other) => other.id === job.id);
    setApplied((ids) => new Set(ids).add(job.id));
    keep({
      path: window.location.pathname,
      query,
      jobs: (mine?.jobs ?? []).filter((other) => other.id !== job.id),
      offset: offset - 1,
      more,
      at: mine?.at,
    });
    setSaid(`${job.title} marked applied.`);
    setFocusId((shown[at + 1] ?? shown[at - 1])?.id ?? null);
  }

  function loadMore() {
    // The list's own page, read before the request: the seeker may have left
    // for a job posting by the time it answers (review, 2026-10-10).
    const path = window.location.pathname;
    start(async () => {
      // Every job that left since the API handed it over moved the rest up
      // one; asking from further back only sends repeats, dropped by id.
      const gone = handedFirst.length + handedLoaded.length - first.length - loaded.length;
      const page = await nextPage({
        query,
        source,
        jobs: [...initial, ...handedLoaded],
        offset: Math.max(0, offset - gone),
      });
      if (page.error != null) {
        setError("Couldn't load more jobs. Try again in a moment.");
        return;
      }
      const { fresh } = page;
      setError(null);
      keep({
        path,
        query,
        jobs: [...handedLoaded, ...fresh],
        offset: page.offset + gone,
        more: page.more,
      });
      setSaid(
        fresh.length === 0
          ? "No more jobs."
          : `${fresh.length} more ${fresh.length === 1 ? "job" : "jobs"} loaded.`,
      );
      // The first new card: an opening of a job already shown draws none.
      const shownJobs = new Set(
        [...first, ...loaded].map(openingsKey).filter((key): key is string => key !== null),
      );
      setFocusId((oneCardEach(fresh, shownJobs)[0] ?? fresh[0])?.id ?? null);
    });
  }

  const card = (job: JobListing) => (
    <ListingCard
      job={job}
      stage={now[job.id] ?? null}
      tailored={tailoredIds.has(job.id)}
      canMarkApplied={canMarkApplied}
      onApplied={() => markedApplied(job)}
      openings={openingsLeft(job, offFeed)}
    />
  );

  return (
    <>
      <ul ref={list} className="mt-4 flex flex-col gap-3">
        {(whole ? firstCards : firstCards.slice(0, FIRST_DRAW)).map((job, i) => (
          // The cards rise in as the feed arrives, 50ms apart and capped at
          // the sixth, about a screenful, so the list never makes anyone wait.
          <li
            key={job.id}
            data-job-id={job.id}
            data-shortcut-row
            style={fromSnapshot ? undefined : { animationDelay: `${Math.min(i, 6) * 50}ms` }}
            className={fromSnapshot ? undefined : "animate-rise"}
          >
            {card(job)}
          </li>
        ))}
        {(whole ? loadedCards : []).map((job, i) => (
          // A loaded page rises in the same way, counted within its own page.
          <li
            key={job.id}
            data-job-id={job.id}
            data-shortcut-row
            style={
              fromSnapshot ? undefined : { animationDelay: `${Math.min(i % PAGE_SIZE, 6) * 50}ms` }
            }
            className={fromSnapshot ? undefined : "animate-rise"}
          >
            {card(job)}
          </li>
        ))}
      </ul>

      <div className="mt-6 flex flex-col items-center gap-2">
        {/* Not under the first screenful: it would sit there for a moment
            before the rest of the page's cards push it down. */}
        {!whole ? null : more ? (
          <Button
            variant="secondary"
            onClick={loadMore}
            disabled={pending}
            aria-describedby={error ? "feed-list-error" : undefined}
          >
            {pending ? "Loading…" : error ? "Try Again" : "Load More Jobs"}
          </Button>
        ) : (
          loaded.length > 0 && (
            <p className="text-body text-ink-meta">That&apos;s every job that matches.</p>
          )
        )}
        {error && (
          <p id="feed-list-error" className="text-body text-danger">
            {error}
          </p>
        )}
        <p role="status" className="sr-only">
          {said}
        </p>
      </div>
    </>
  );
}
