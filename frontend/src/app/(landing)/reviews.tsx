import { cn } from "@/lib/cn";

import { reviews } from "./data";
import { CONTAINER, TYPE } from "./layout-parts";

const SECONDS_PER_REVIEW = 9;

/**
 * The reviews row. The track is the one landmark named "What people say":
 * it takes keyboard focus so the row can be paused and scrolled by hand. The
 * section around it is left unnamed, so screen readers list one "What people
 * say" region, not two (2026-12-30: both were named by the h2, which the
 * website tour's region lookup found twice).
 */
export function Reviews() {
  return (
    <section className="overflow-hidden pt-10 pb-16 sm:pt-12 sm:pb-24">
      <div className={CONTAINER}>
        <h2 id="reviews-title" className={cn(TYPE.chapter, "text-ink")}>
          What people say
        </h2>
      </div>
      <div
        role="region"
        aria-labelledby="reviews-title"
        tabIndex={0}
        className="review-track mt-10 py-1 sm:mt-12"
      >
        <div
          className="review-row flex w-max"
          style={{ animationDuration: `${reviews.length * SECONDS_PER_REVIEW}s` }}
        >
          {[false, true].map((copy) => (
            <ul
              key={String(copy)}
              aria-hidden={copy || undefined}
              className={cn("flex gap-5 pr-5", copy && "motion-reduce:hidden")}
            >
              {reviews.map((review) => (
                <li key={review.name} className="flex w-[min(25rem,82vw)] shrink-0">
                  <figure className="border-border-surface flex w-full flex-col justify-between gap-10 rounded-3xl border bg-(--mk-quote) p-7 sm:p-9">
                    <blockquote className="font-display text-ink text-xl leading-snug font-medium text-pretty [word-spacing:0.05em] sm:text-2xl">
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
          ))}
        </div>
      </div>
    </section>
  );
}
