import { Skeleton } from "@/components/shadcn/skeleton";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";

import { BackLink } from "../../back-link";
import { SEEKER_GUTTER } from "../../gutter";
import { JobActionBar } from "../../jobs/[jobId]/action-bar";
import { JOB_PAGE_WIDTH, JobViewHeaderSkeleton } from "../../jobs/[jobId]/job-view";

/**
 * One application while the tracker and the job's reads land (KAN-368):
 * the page (./page.tsx) waits on the scored tracker read and on the job
 * page's loader, so a click on a tracker row or card drew nothing new until
 * both answered. Now the prefetched state below is drawn in the click's
 * next frame (../../home/loading.tsx says why only the slow pages have
 * one).
 *
 * PREFETCHING THIS ROUTE IS CHEAP ONLY BECAUSE ITS TITLE IS. A loading
 * boundary makes every visible link to it prefetch, and a prefetch renders
 * the route's head, so generateMetadata reads the job posting alone, never
 * the scored tracker (./page.tsx).
 *
 * The page's own frame: the job page's width, the action bar with Back to
 * the tracker (live), the job's header card (JobViewHeaderSkeleton, the job
 * page's), the tabs, then Progress, the tab that opens first.
 */
export default function ApplicationLoading() {
  return (
    <div className={cn(JOB_PAGE_WIDTH, SEEKER_GUTTER)}>
      <JobActionBar
        back={
          <BackLink
            parent={{ href: "/applications", name: "Tracker" }}
            named
            className="group/back"
          />
        }
      />

      <div role="status">
        <span className="sr-only">Loading the application</span>
        <JobViewHeaderSkeleton />

        <Skeleton aria-hidden="true" className="mt-5 h-9 w-full max-w-lg" />
        <Card aria-hidden="true" className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2">
          <Skeleton className="h-10 w-40" />
          <div className="flex min-w-0 flex-1 basis-64 flex-col gap-1">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        </Card>
        <Skeleton aria-hidden="true" className="rounded-card mt-6 h-40 w-full" />
        <div aria-hidden="true" className="mt-5 grid gap-3 md:grid-cols-3">
          <Skeleton className="rounded-card h-40" />
          <Skeleton className="rounded-card h-40" />
          <Skeleton className="rounded-card h-40" />
        </div>
      </div>
    </div>
  );
}
