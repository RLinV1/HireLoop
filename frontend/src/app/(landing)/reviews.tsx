"use client";

import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react/ssr";
import { useInView } from "motion/react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { cn } from "@/lib/cn";

import { reviews } from "./data";
import { useLoopsHeld, useMediaQuery } from "./hooks";
import { CONTAINER, TYPE } from "./layout-parts";

const STEP_MS = 4000;

export function Reviews() {
  const track = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; left: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [resting, setResting] = useState(false);
  const [moves, setMoves] = useState(0);
  const inView = useInView(track, { amount: 0.35 });
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const held = useLoopsHeld();
  const run = inView && !dragging && !resting && !held && reduced === false;

  const slide = (way: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    const [first, second] = el.querySelectorAll("li");
    const step = second.offsetLeft - first.offsetLeft;
    const lap = step * reviews.length;
    const end = el.scrollWidth - el.clientWidth;
    if (way === 1 && el.scrollLeft + step > end) el.scrollLeft -= lap;
    if (way === -1 && el.scrollLeft < step) el.scrollLeft += lap;
    el.scrollTo({
      left: el.scrollLeft + way * step,
      behavior: reduced ? "auto" : "smooth",
    });
    setMoves((count) => count + 1);
  };

  useEffect(() => {
    const el = track.current;
    const card = el?.querySelectorAll("li")[reviews.length];
    if (el && card) el.scrollLeft = card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2;
  }, []);

  const advance = useEffectEvent(() => slide(1));

  useEffect(() => {
    if (!run) return;
    const id = window.setTimeout(advance, STEP_MS);
    return () => window.clearTimeout(id);
  }, [run, moves]);

  const release = () => {
    grab.current = null;
    setDragging(false);
  };

  return (
    <section aria-labelledby="reviews-title" className="overflow-hidden py-16 sm:py-24">
      <div className={cn(CONTAINER, "flex items-end justify-between gap-6")}>
        <h2 id="reviews-title" className={cn(TYPE.chapter, "text-ink")}>
          What people say
        </h2>
        <div className="flex gap-2">
          {([-1, 1] as const).map((way) => (
            <button
              key={way}
              type="button"
              aria-label={way === 1 ? "Next Review" : "Previous Review"}
              onClick={() => slide(way)}
              className="text-ink grid size-12 place-items-center rounded-full bg-slate-900/[0.05] transition-colors hover:bg-slate-900/[0.1]"
            >
              {way === 1 ? (
                <CaretRightIcon aria-hidden className="size-5" />
              ) : (
                <CaretLeftIcon aria-hidden className="size-5" />
              )}
            </button>
          ))}
        </div>
      </div>
      <div
        ref={track}
        role="region"
        aria-labelledby="reviews-title"
        tabIndex={0}
        className={cn(
          "review-track relative mt-10 overflow-x-auto py-1 sm:mt-12",
          dragging ? "cursor-grabbing select-none" : "cursor-grab snap-x snap-mandatory",
        )}
        onFocus={(event) => setResting(event.target.matches(":focus-visible"))}
        onBlur={() => setResting(false)}
        onPointerEnter={(event) => event.pointerType === "mouse" && setResting(true)}
        onPointerLeave={(event) => event.pointerType === "mouse" && setResting(false)}
        onPointerDown={(event) => {
          setMoves((count) => count + 1);
          if (event.pointerType !== "mouse" || event.button !== 0) return;
          grab.current = { x: event.clientX, left: event.currentTarget.scrollLeft };
          event.currentTarget.setPointerCapture(event.pointerId);
          setDragging(true);
        }}
        onPointerMove={(event) => {
          if (grab.current)
            event.currentTarget.scrollLeft = grab.current.left - (event.clientX - grab.current.x);
        }}
        onPointerUp={release}
        onPointerCancel={release}
      >
        <ul className="flex w-max gap-5">
          {[...reviews, ...reviews].map((review, i) => (
            <li
              key={i}
              aria-hidden={i >= reviews.length || undefined}
              className="flex w-[min(25rem,82vw)] shrink-0 snap-center"
            >
              <figure className="bg-well flex w-full flex-col justify-between gap-10 rounded-3xl p-7 sm:p-9">
                <blockquote className="font-display text-ink text-xl leading-snug font-medium tracking-[-0.01em] text-pretty sm:text-2xl">
                  “{review.quote}”
                </blockquote>
                <figcaption className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className="bg-brand grid size-11 shrink-0 place-items-center rounded-full font-semibold text-white"
                  >
                    {review.name[0]}
                  </span>
                  <span>
                    <span className="text-ink block font-semibold">{review.name}</span>
                    <span className="text-ink-meta block text-sm">{review.role}</span>
                  </span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
