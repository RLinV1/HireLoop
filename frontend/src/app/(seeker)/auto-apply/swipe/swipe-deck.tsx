"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentProps,
  type PointerEvent,
} from "react";

import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";
import {
  ArrowCounterClockwiseIcon,
  CheckIcon,
  HandSwipeRightIcon,
  XIcon,
} from "@phosphor-icons/react/ssr";

import type { JobListing } from "../../jobs/listings";
import { getSwipeMatches, swipePass, swipeQueue, swipeUnpass, swipeUnqueue } from "./actions";
import { dragSpeed, keyWay, THROW, throwWay, type Way } from "./card";
import { whenBack } from "./check-again";
import { refillFrom } from "./refill";
import { SwipeCard } from "./swipe-card";

type Thrown = { job: JobListing; way: Way };

/** How long a thrown card stays drawn while it flies off, in milliseconds. */
const FLIGHT = 300;
/** A refill is asked for when fewer cards than this are left. */
const REFILL_BELOW = 3;

/**
 * The Swipe tab's deck (./page.tsx), the phone apps' swipe screen in the
 * browser: one match at a time, best first. Right (a drag or flick, the Queue button
 * or the right arrow key) queues it for auto apply; left skips it. The card
 * leaves at once; if the server refuses, it comes back on top with the
 * reason. Undo takes back the last swipe. The server's writes go one at a
 * time, in the order of the swipes, so Undo always takes back the last.
 * A refill that read while swipes were saving never ends the deck
 * (./refill.ts); a failed one says so, with Try Again.
 */
export function SwipeDeck({
  initial,
  submitForMe,
}: {
  initial: JobListing[];
  submitForMe: boolean;
}) {
  const [cards, setCards] = useState(initial);
  const [undo, setUndo] = useState<Thrown | null>(null);
  const [gone, setGone] = useState<Thrown[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [queued, setQueued] = useState(0);
  const [exhausted, setExhausted] = useState(false);
  const [loadFailed, setLoadFailed] = useState(false);
  // Bumped when a write lands and when a refill must read again: both can
  // mean a refill is due while the deck's length stays the same.
  const [landed, setLanded] = useState(0);
  const [drag, setDrag] = useState(0);
  const seen = useRef(new Set(initial.map((job) => job.id)));
  const writes = useRef<Promise<unknown>>(Promise.resolve());
  const refilling = useRef(false);
  // Writes started, and those not landed yet
  const started = useRef(0);
  const saving = useRef(0);
  const start = useRef<number | null>(null);
  const path = useRef<{ x: number; at: number }[]>([]);
  const swiped = useRef(new Set<string>());
  const deck = useRef<HTMLElement>(null);

  const restore = useCallback((job: JobListing) => {
    swiped.current.delete(job.id);
    start.current = null;
    setDrag(0);
    setGone((now) => now.filter((card) => card.job.id !== job.id));
    setCards((now) => [job, ...now]);
  }, []);

  /** One write at a time, in order. */
  const serial = useCallback(<T,>(work: () => Promise<T>) => {
    started.current += 1;
    saving.current += 1;
    const next = writes.current.then(work, work).finally(() => {
      saving.current -= 1;
      setLanded((n) => n + 1);
    });
    writes.current = next.catch(() => {});
    return next;
  }, []);

  useEffect(() => {
    if (cards.length >= REFILL_BELOW || exhausted || loadFailed || refilling.current) return;
    refilling.current = true;
    const startedBefore = started.current;
    const savingBefore = saving.current > 0;
    getSwipeMatches()
      .catch(() => null)
      .then((read) => {
        refilling.current = false;
        const out = refillFrom(
          read,
          seen.current,
          savingBefore || started.current !== startedBefore,
          saving.current > 0,
        );
        out.fresh.forEach((job) => seen.current.add(job.id));
        if (out.fresh.length) setCards((now) => [...now, ...out.fresh]);
        if (out.exhausted) setExhausted(true);
        if (out.failed) setLoadFailed(true);
        if (out.again) setLanded((n) => n + 1);
      });
  }, [cards.length, exhausted, loadFailed, landed]);

  const lookAgain = useCallback(() => {
    setExhausted(false);
    setLoadFailed(false);
  }, []);
  const empty = cards.length === 0;
  useEffect(() => (empty ? whenBack(lookAgain) : undefined), [empty, lookAgain]);

  const swipe = useCallback(
    (way: Way) => {
      const job = cards[0];
      if (!job || swiped.current.has(job.id)) return;
      swiped.current.add(job.id);
      if (deck.current?.querySelector("article")?.parentElement?.contains(document.activeElement))
        deck.current.focus({ preventScroll: true });
      start.current = null;
      setCards((now) => now.slice(1));
      setMessage(null);
      setDrag(0);
      if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        const thrown = { job, way };
        setGone((now) => [thrown, ...now]);
        window.setTimeout(() => setGone((now) => now.filter((card) => card !== thrown)), FLIGHT);
      }
      void serial(async () => {
        const { error } = await (way === "right" ? swipeQueue(job.id) : swipePass(job.id));
        if (error) {
          restore(job);
          setMessage(error);
          return;
        }
        if (way === "right") setQueued((n) => n + 1);
        setUndo({ job, way });
      });
    },
    [cards, serial, restore],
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
      restore(last.job);
    });
  }, [undo, serial, restore]);

  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      // A menu, list or tab row that handled the arrow keeps it.
      if (event.defaultPrevented) return;
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          target.closest(
            "input, textarea, select, [role=dialog], [role=menu], [role=listbox], [role=tablist]",
          ))
      )
        return;
      const way = keyWay(event);
      if (way) swipe(way);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [swipe]);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    const target = event.target as Element;
    if (event.button !== 0 || target.closest("a, summary, button, [role=dialog]")) return;
    if (!event.currentTarget.contains(target)) return;
    if (event.clientX > target.getBoundingClientRect().left + target.clientWidth) return;
    start.current = event.clientX;
    path.current = [{ x: event.clientX, at: event.timeStamp }];
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function onPointerMove(event: PointerEvent<HTMLElement>) {
    if (start.current == null) return;
    if (event.buttons === 0) return onPointerCancel();
    path.current = [...path.current.slice(-19), { x: event.clientX, at: event.timeStamp }];
    setDrag(event.clientX - start.current);
  }
  function onPointerUp(event: PointerEvent<HTMLElement>) {
    if (start.current == null) return;
    const way = throwWay(event.clientX - start.current, dragSpeed(path.current, event.timeStamp));
    start.current = null;
    if (way) swipe(way);
    else setDrag(0);
  }
  function onPointerCancel() {
    start.current = null;
    setDrag(0);
  }

  const top = cards[0];
  const line = submitForMe
    ? "Right swipes join your queue, and HireLoop submits each form it fills completely."
    : "Right swipes join your queue.";
  const stack = cards
    .slice(0, 3)
    .map((job, depth) => ({ job, depth, way: null as Way | null }))
    .reverse()
    .concat(gone.map(({ job, way }) => ({ job, depth: 0, way })));

  return (
    <section
      ref={deck}
      tabIndex={-1}
      aria-label="Swipe"
      className="@container/swipe flex w-full flex-col items-center gap-3 overflow-x-clip outline-none"
    >
      <p aria-live="polite" className="text-note text-ink-meta text-center">
        {line}
        {queued > 0 && ` ${queued} queued this visit.`}
      </p>
      <p role="status" className="sr-only">
        {top && top.id !== initial[0]?.id && `Now showing ${top.title} at ${top.company}.`}
      </p>
      {stack.length > 0 ? (
        <div className="relative isolate mb-6 h-[clamp(20rem,100dvh-21rem,52rem)] w-full max-w-6xl">
          {stack.map(({ job, depth, way }) => {
            const front = depth === 0 && way === null;
            const moved = way ? (way === "right" ? THROW : -THROW) : front ? drag : 0;
            return (
              <SwipeCard
                key={job.id}
                job={job}
                queueStamp={Math.min(1, Math.max(0, moved / THROW))}
                skipStamp={Math.min(1, Math.max(0, -moved / THROW))}
                inert={!front}
                aria-hidden={!front}
                onDragStart={(event) => event.preventDefault()}
                {...(front && { onPointerDown, onPointerMove, onPointerUp, onPointerCancel })}
                style={{
                  zIndex: way ? 4 : 3 - depth,
                  opacity: way ? 0 : 1,
                  translate: way
                    ? `${way === "right" ? 150 : -150}% 0`
                    : `${front ? drag : 0}px ${depth * 0.75}rem`,
                  rotate: way ? `${way === "right" ? 20 : -20}deg` : `${front ? drag / 20 : 0}deg`,
                  scale: `${1 - depth * 0.05}`,
                  transition:
                    front && drag !== 0
                      ? "none"
                      : "translate 300ms var(--ease-glide), rotate 300ms var(--ease-glide), scale 300ms var(--ease-glide), opacity 300ms var(--ease-exit)",
                }}
                className={front ? "cursor-grab active:cursor-grabbing" : "origin-bottom"}
              />
            );
          })}
        </div>
      ) : (
        <EmptyState
          Icon={HandSwipeRightIcon}
          title={
            loadFailed
              ? "Your Matches Aren't Loading"
              : exhausted
                ? "You've Seen Every Match"
                : "Finding Matches"
          }
          action={
            loadFailed ? (
              <Button variant="secondary" onClick={lookAgain}>
                Try Again
              </Button>
            ) : exhausted ? (
              <Button variant="secondary" onClick={lookAgain}>
                Check Again
              </Button>
            ) : undefined
          }
          compact
        >
          {loadFailed
            ? "We couldn't reach your matches."
            : exhausted
              ? "New matches show here as jobs are posted."
              : "One moment."}
        </EmptyState>
      )}
      {message && (
        <p role="alert" className="text-note text-danger text-center">
          {message}
        </p>
      )}
      <div className="flex items-start gap-6">
        <RoundButton
          label="Undo"
          Icon={ArrowCounterClockwiseIcon}
          onClick={takeBack}
          disabled={!undo}
          circle="mt-2 size-12 border-warning-strong text-warning-strong"
        />
        <RoundButton
          label="Skip"
          Icon={XIcon}
          onClick={() => swipe("left")}
          disabled={!top}
          circle="size-16 border-danger text-danger"
        />
        <RoundButton
          label="Queue"
          Icon={CheckIcon}
          onClick={() => swipe("right")}
          disabled={!top}
          circle="size-16 border-positive-ink text-positive-ink"
        />
      </div>
    </section>
  );
}

function RoundButton({
  label,
  Icon,
  circle,
  ...props
}: ComponentProps<"button"> & { label: string; Icon: typeof XIcon; circle: string }) {
  return (
    <button
      type="button"
      className="group flex w-16 cursor-pointer flex-col items-center gap-1 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-40"
      {...props}
    >
      <span
        className={cn(
          "bg-panel shadow-lift group-focus-visible:ring-brand-ring flex items-center justify-center rounded-full border-2 transition-transform duration-150 group-focus-visible:ring-2 group-focus-visible:ring-offset-2 group-active:scale-90",
          circle,
        )}
      >
        <Icon aria-hidden weight="bold" className="size-1/2" />
      </span>
      <span className="text-note text-ink-meta">{label}</span>
    </button>
  );
}
