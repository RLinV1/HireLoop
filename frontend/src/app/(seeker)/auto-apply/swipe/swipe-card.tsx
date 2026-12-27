import {
  ArrowsOutIcon,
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
import { useEffect, useRef, useState, type ComponentProps } from "react";

import { CompanyLogo } from "@/components/company-logo";
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Skeleton } from "@/components/shadcn/skeleton";
import { ButtonLink } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { jobLogo } from "@/lib/job-logo";
import { matchTier } from "@/lib/match";

import { JobDescription } from "../../jobs/[jobId]/description";
import type { JobListing } from "../../jobs/listings";
import { MatchScoreRing } from "../../jobs/match-rail";
import { swipeDescription } from "./actions";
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
  const [open, setOpen] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const posting = usePosting(job.id);
  const pay = cardPay(job);
  const facts = cardFacts(job);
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
      <div className="min-h-0 flex-1 touch-pan-y overflow-y-auto @3xl/swipe:grid @3xl/swipe:grid-cols-[20rem_minmax(0,1fr)] @3xl/swipe:overflow-hidden @5xl/swipe:grid-cols-[24rem_minmax(0,1fr)]">
        <div className="from-brand-tint to-panel @3xl/swipe:to-well flex touch-pan-y flex-col gap-2 bg-linear-to-b p-4 @3xl/swipe:min-h-0 @3xl/swipe:gap-3 @3xl/swipe:overflow-y-auto @3xl/swipe:p-6">
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3 @3xl/swipe:items-center">
            <CompanyLogo
              name={job.company}
              src={jobLogo(job)}
              className="text-title rounded-card size-12 @3xl/swipe:size-20"
            />
            <div className="min-w-0 @3xl/swipe:col-span-3 @3xl/swipe:row-start-2">
              <h2
                title={job.title}
                className="text-subtitle @3xl/swipe:text-title text-ink line-clamp-3 break-words"
              >
                {job.title}
              </h2>
              <p className="text-body text-ink-muted truncate">{job.company}</p>
            </div>
            {job.match != null && (
              <div className="flex items-center gap-2 @3xl/swipe:col-start-3 @3xl/swipe:row-start-1">
                <span
                  aria-hidden="true"
                  className="text-label text-ink hidden font-semibold @md/swipe:inline"
                >
                  {matchTier(job.match)}
                </span>
                <MatchScoreRing score={job.match} />
              </div>
            )}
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
            {facts.map(({ kind, label }) => {
              const Icon = ICON[kind];
              return (
                <li
                  key={kind}
                  className="bg-panel text-note text-ink flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1"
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
        <div
          role="region"
          aria-label="Job Description"
          tabIndex={0}
          className="border-border-subtle focus-visible:ring-brand-ring touch-pan-y border-t p-4 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset @3xl/swipe:min-h-0 @3xl/swipe:overflow-y-auto @3xl/swipe:border-t-0 @3xl/swipe:border-l @3xl/swipe:px-8 @3xl/swipe:py-6 [&>div]:mt-0 [&>div>:first-child]:mt-0"
        >
          <PostingText job={job} pay={pay} posting={posting} />
        </div>
      </div>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-label text-brand border-border-subtle focus-visible:ring-brand-ring flex shrink-0 cursor-pointer items-center justify-center gap-1.5 border-t py-3 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
      >
        View Full Job
        <ArrowsOutIcon aria-hidden className="size-4" />
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl" initialFocus={body}>
          <DialogHeader>
            <DialogTitle>{job.title}</DialogTitle>
            <DialogDescription>
              {[job.company, pay, ...facts.map((fact) => fact.label)].filter(Boolean).join(" · ")}
            </DialogDescription>
          </DialogHeader>
          <DialogBody
            ref={body}
            tabIndex={0}
            className="outline-none [&>div]:mt-0 [&>div>:first-child]:mt-0"
          >
            <PostingText job={job} pay={pay} posting={posting} />
          </DialogBody>
          <DialogFooter>
            <ButtonLink
              variant="secondary"
              href={`/jobs/${encodeURIComponent(job.id)}`}
              target="_blank"
              rel="noopener"
            >
              Open Job Page
            </ButtonLink>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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

type Posting = Awaited<ReturnType<typeof swipeDescription>>;

function usePosting(jobId: string): Posting | null {
  const [posting, setPosting] = useState<Posting | null>(null);
  useEffect(() => {
    let shown = true;
    swipeDescription(jobId)
      .catch(() => ({ text: null, error: "Could not reach the server." }))
      .then((read) => shown && setPosting(read));
    return () => {
      shown = false;
    };
  }, [jobId]);
  return posting;
}

function PostingText({
  job,
  pay,
  posting,
}: {
  job: JobListing;
  pay: string | null;
  posting: Posting | null;
}) {
  if (posting == null) {
    return (
      <div aria-hidden="true" className="flex flex-col gap-3">
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-4/5" />
      </div>
    );
  }
  if (posting.text) {
    return (
      <JobDescription
        text={posting.text}
        company={job.company}
        applyUrl={job.apply_url}
        pay={pay}
      />
    );
  }
  return (
    <p className="text-body text-ink-meta">
      {posting.error
        ? "We couldn't load this job's description."
        : "This posting has no description here."}
    </p>
  );
}
