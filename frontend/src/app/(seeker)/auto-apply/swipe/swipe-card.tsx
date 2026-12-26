import {
  ArrowSquareOutIcon,
  BriefcaseIcon,
  BuildingsIcon,
  CalendarBlankIcon,
  CheckIcon,
  ClockIcon,
  GlobeIcon,
  GraduationCapIcon,
  IdentificationCardIcon,
  MapPinIcon,
  MoneyIcon,
} from "@phosphor-icons/react/ssr";
import type { ComponentProps } from "react";

import { CompanyLogo } from "@/components/company-logo";
import IntentLink from "@/components/intent-link";
import { cn } from "@/lib/cn";
import { jobLogo } from "@/lib/job-logo";
import { matchTier } from "@/lib/match";

import type { JobListing } from "../../jobs/listings";
import { MatchScoreRing } from "../../jobs/match-rail";
import { cardFacts, cardPay, type FactKind } from "./card";

const ICON: Record<FactKind, typeof MapPinIcon> = {
  place: MapPinIcon,
  style: BuildingsIcon,
  type: BriefcaseIcon,
  start: CalendarBlankIcon,
  years: ClockIcon,
  level: GraduationCapIcon,
  visa: IdentificationCardIcon,
  posted: ClockIcon,
  site: GlobeIcon,
};

export function SwipeCard({
  job,
  queueStamp,
  skipStamp,
  className,
  ...props
}: ComponentProps<"article"> & { job: JobListing; queueStamp: number; skipStamp: number }) {
  const pay = cardPay(job);
  const reasons = (job.highlights ?? []).slice(0, 4);
  return (
    <article
      aria-label={`${job.title} at ${job.company}`}
      className={cn(
        "bg-panel border-border-subtle shadow-lift absolute inset-0 flex touch-pan-y flex-col overflow-hidden rounded-3xl border select-none motion-reduce:rotate-none!",
        className,
      )}
      {...props}
    >
      <div className="from-brand-tint to-well relative flex min-h-28 flex-1 items-center justify-center bg-linear-to-br">
        <div className="rounded-3xl bg-white p-2 shadow-sm">
          <CompanyLogo
            name={job.company}
            src={jobLogo(job)}
            className="text-title size-16 rounded-2xl border-0 bg-white [@media(min-height:50rem)]:size-28"
          />
        </div>
        {job.match != null && (
          <div className="bg-panel absolute top-3 right-3 flex w-20 flex-col items-center rounded-2xl px-1 py-2 shadow-sm">
            <MatchScoreRing score={job.match} />
            <span aria-hidden="true" className="text-meta text-ink mt-1 text-center font-semibold">
              {matchTier(job.match)}
            </span>
          </div>
        )}
      </div>
      <div className="flex min-h-0 touch-pan-y flex-col gap-3 overflow-y-auto px-5 pt-4 pb-2">
        <div className="min-w-0">
          <h2 title={job.title} className="text-title text-ink line-clamp-2 break-words">
            {job.title}
          </h2>
          <p className="text-body text-ink-muted truncate">{job.company}</p>
        </div>
        {pay ? (
          <p className="text-subtitle text-positive-ink flex items-center gap-2">
            <MoneyIcon aria-hidden className="size-5 shrink-0" />
            {pay}
          </p>
        ) : (
          <p className="text-note text-ink-meta">Pay Not Listed</p>
        )}
        <ul className="flex flex-wrap gap-1.5">
          {cardFacts(job).map(({ kind, label }) => {
            const Icon = ICON[kind];
            return (
              <li
                key={kind}
                className="bg-well text-note text-ink flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1"
              >
                <Icon aria-hidden className="text-ink-meta size-3.5 shrink-0" />
                <span className="truncate">{label}</span>
              </li>
            );
          })}
        </ul>
        {reasons.length > 0 && (
          <div>
            <h3 className="text-label text-ink font-semibold">Why It Fits</h3>
            <ul className="mt-1.5 flex flex-col gap-1">
              {reasons.map((reason) => (
                <li key={reason.text} className="flex items-start gap-2">
                  <span className="sr-only">
                    {reason.met ? "In your favour:" : "Worth weighing:"}
                  </span>
                  <span
                    aria-hidden="true"
                    className="flex size-4 shrink-0 items-center justify-center"
                  >
                    {reason.met ? (
                      <CheckIcon weight="bold" className="text-positive-ink size-4" />
                    ) : (
                      <span className="bg-ink-faint size-1.5 rounded-full" />
                    )}
                  </span>
                  <span
                    title={reason.detail ?? reason.text}
                    className={cn(
                      "text-label line-clamp-2",
                      reason.met ? "text-ink" : "text-ink-muted",
                    )}
                  >
                    {reason.text}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
      <IntentLink
        href={`/jobs/${encodeURIComponent(job.id)}`}
        target="_blank"
        rel="noopener"
        draggable={false}
        className="text-label text-brand border-border-subtle focus-visible:ring-brand-ring flex shrink-0 cursor-pointer items-center justify-center gap-1.5 border-t py-3 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
      >
        View Full Job
        <ArrowSquareOutIcon aria-hidden className="size-4" />
      </IntentLink>
      <span
        aria-hidden="true"
        style={{ opacity: queueStamp }}
        className="text-heading text-positive-ink border-positive-ink bg-panel pointer-events-none absolute top-8 left-5 -rotate-12 rounded-xl border-4 px-3 py-1 uppercase"
      >
        Queue
      </span>
      <span
        aria-hidden="true"
        style={{ opacity: skipStamp }}
        className="text-heading text-danger border-danger bg-panel pointer-events-none absolute top-8 right-5 rotate-12 rounded-xl border-4 px-3 py-1 uppercase"
      >
        Skip
      </span>
    </article>
  );
}
