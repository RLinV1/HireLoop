"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";

import { CompanyLogo } from "@/components/company-logo";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { jobLogo } from "@/lib/job-logo";
import {
  ArrowCounterClockwiseIcon,
  CheckIcon,
  HandSwipeRightIcon,
  XIcon,
} from "@phosphor-icons/react/ssr";

import { formatPlaces, formatPosted, formatSalary, formatWorkStyle } from "../../jobs/format";
import type { JobListing } from "../../jobs/listings";
import { getSwipeMatches, swipePass, swipeQueue, swipeUnpass, swipeUnqueue } from "./actions";

type Way = "right" | "left";

/** How far a card is dragged before letting go swipes it, in pixels. */
const THROW = 120;
/** A refill is asked for when fewer cards than this are left. */
const REFILL_BELOW = 3;

/**
 * The Swipe tab's deck (./page.tsx), the phone apps' swipe screen in the
 * browser: one match at a time, best first. Right (drag, the Queue button
 * or the right arrow key) queues it for auto apply; left skips it. The card
 * leaves at once; if the server refuses, it comes back on top with the
 * reason. Undo takes back the last swipe. The server's writes go one at a
 * time, in the order of the swipes, so Undo always takes back the last.
 */
export function SwipeDeck({
  initial,
  submitForMe,
}: {
  initial: JobListing[];
  submitForMe: boolean;
}) {
  const [cards, setCards] = useState(initial);
  const [undo, setUndo] = useState<{ job: JobListing; way: Way } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [queued, setQueued] = useState(0);
  const [exhausted, setExhausted] = useState(false);
  const [drag, setDrag] = useState(0);
  const seen = useRef(new Set(initial.map((job) => job.id)));
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  const refilling = useRef(false);
  const start = useRef<number | null>(null);

  /** One write at a time, in order. */
  const serial = useCallback(<T,>(work: () => Promise<T>) => {
    const next = writes.current.then(work, work);
    writes.current = next.catch(() => {});
    return next;
  }, []);

  useEffect(() => {
    if (cards.length >= REFILL_BELOW || exhausted || refilling.current) return;
    refilling.current = true;
    getSwipeMatches()
      .then((more) => {
        const fresh = Array.isArray(more) ? more.filter((job) => !seen.current.has(job.id)) : [];
        fresh.forEach((job) => seen.current.add(job.id));
        if (!fresh.length) setExhausted(true);
        else setCards((now) => [...now, ...fresh]);
      })
      .finally(() => {
        refilling.current = false;
      });
  }, [cards.length, exhausted]);

  const swipe = useCallback(
    (way: Way) => {
      const job = cards[0];
      if (!job) return;
      setCards((now) => now.slice(1));
      setMessage(null);
      setDrag(0);
      void serial(async () => {
        const { error } = await (way === "right" ? swipeQueue(job.id) : swipePass(job.id));
        if (error) {
          setCards((now) => [job, ...now]);
          setMessage(error);
          return;
        }
        if (way === "right") setQueued((n) => n + 1);
        setUndo({ job, way });
      });
    },
    [cards, serial],
  );

  const takeBack = useCallback(() => {
    const last = undo;
    if (!last) return;
    setUndo(null);
    void serial(async () => {
      const { error } = await (last.way === "right"
        ? swipeUnqueue(last.job.id)
        : swipeUnpass(last.job.id));
      if (error) {
        setMessage(error);
        return;
      }
      if (last.way === "right") setQueued((n) => Math.max(0, n - 1));
      setCards((now) => [last.job, ...now]);
    });
  }, [undo, serial]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null;
      if (target && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)))
        return;
      if (event.key === "ArrowRight") swipe("right");
      else if (event.key === "ArrowLeft") swipe("left");
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [swipe]);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    start.current = event.clientX;
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (start.current != null) setDrag(event.clientX - start.current);
  }
  function onPointerUp() {
    const moved = drag;
    start.current = null;
    if (moved > THROW) swipe("right");
    else if (moved < -THROW) swipe("left");
    else setDrag(0);
  }

  const top = cards[0];
  const line = submitForMe
    ? "Right swipes join your queue, and HireLoop submits each form it fills completely."
    : "Right swipes join your queue.";

  return (
    <section aria-label="Swipe" className="mx-auto flex max-w-md flex-col items-center gap-4">
      <p className="text-note text-ink-meta text-center">{line}</p>
      {top ? (
        <article
          aria-label={`${top.title} at ${top.company}`}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={() => {
            start.current = null;
            setDrag(0);
          }}
          style={{ transform: `translateX(${drag}px) rotate(${drag / 20}deg)` }}
          className="bg-panel border-border-subtle w-full cursor-grab touch-pan-y rounded-2xl border p-6 shadow-sm select-none active:cursor-grabbing"
        >
          <div className="flex items-center gap-3">
            <CompanyLogo name={top.company} src={jobLogo(top)} className="size-12" />
            <div className="min-w-0">
              <p className="text-label text-ink-meta truncate">{top.company}</p>
              <h2 className="text-title text-ink">{top.title}</h2>
            </div>
          </div>
          <ul className="text-body text-ink mt-4 flex flex-col gap-1">
            {formatPlaces(top.location_label ?? top.location) && (
              <li>{formatPlaces(top.location_label ?? top.location)}</li>
            )}
            {top.work_style && <li>{formatWorkStyle(top.work_style)}</li>}
            {top.salary_currency && top.salary_period && (
              <li>
                {formatSalary({
                  salary: top.salary ?? undefined,
                  salaryMin: top.salary_min ?? undefined,
                  salaryMax: top.salary_max ?? undefined,
                  salaryCurrency: top.salary_currency,
                  salaryPeriod: top.salary_period,
                })}
              </li>
            )}
            {top.posted_at && (
              <li className="text-ink-meta">Posted {formatPosted(top.posted_at)}</li>
            )}
          </ul>
          {top.match != null && (
            <p className="text-label text-brand mt-4 font-semibold">{top.match}% match</p>
          )}
        </article>
      ) : (
        <EmptyState
          Icon={HandSwipeRightIcon}
          title={exhausted ? "You've Seen Every Match" : "Finding Matches"}
          compact
        >
          {exhausted ? "New matches show here as jobs are posted." : "One moment."}
        </EmptyState>
      )}
      {message && (
        <p role="alert" className="text-note text-danger text-center">
          {message}
        </p>
      )}
      <div className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => swipe("left")} disabled={!top} aria-label="Skip">
          <XIcon aria-hidden className="size-4" />
          Skip
        </Button>
        <Button variant="secondary" onClick={takeBack} disabled={!undo} aria-label="Undo">
          <ArrowCounterClockwiseIcon aria-hidden className="size-4" />
          Undo
        </Button>
        <Button onClick={() => swipe("right")} disabled={!top} aria-label="Queue">
          <CheckIcon aria-hidden className="size-4" />
          Queue
        </Button>
      </div>
      <p aria-live="polite" className="text-note text-ink-meta">
        {queued > 0 ? `${queued} queued this visit` : "\u00a0"}
      </p>
    </section>
  );
}
