"use client";

import { CaretLeftIcon, CaretRightIcon } from "@phosphor-icons/react/ssr";
import { useRef, useState } from "react";

import { cn } from "@/lib/cn";

import { reviews } from "./data";
import { CONTAINER, TYPE } from "./layout-parts";

export function Reviews() {
  const track = useRef<HTMLDivElement>(null);
  const grab = useRef<{ x: number; left: number } | null>(null);
  const [dragging, setDragging] = useState(false);

  const slide = (way: 1 | -1) => {
    const el = track.current;
    const card = el?.querySelector("li");
    if (!el || !card) return;
    const end = el.scrollWidth - el.clientWidth;
    const wrap = way === 1 ? el.scrollLeft >= end - 4 : el.scrollLeft <= 4;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollTo({
      left: wrap ? (way === 1 ? 0 : end) : el.scrollLeft + way * (card.offsetWidth + 20),
      behavior: still ? "auto" : "smooth",
    });
  };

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
          "review-track mt-10 overflow-x-auto py-1 sm:mt-12",
          dragging ? "cursor-grabbing select-none" : "cursor-grab snap-x snap-mandatory",
        )}
        onPointerDown={(event) => {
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
          {reviews.map((review) => (
            <li key={review.name} className="flex w-[min(25rem,82vw)] shrink-0 snap-start">
              <figure className="bg-well flex w-full flex-col justify-between gap-10 rounded-3xl p-7 sm:p-9">
                <blockquote className="font-display text-ink text-xl leading-snug font-medium tracking-[-0.01em] text-pretty sm:text-2xl">
                  “{review.quote}”
                </blockquote>
                <figcaption>
                  <span className="text-ink block font-semibold">{review.name}</span>
                  <span className="text-ink-meta block text-sm">{review.role}</span>
                </figcaption>
              </figure>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
