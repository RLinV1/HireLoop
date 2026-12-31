import { Skeleton } from "@/components/shadcn/skeleton";
import { Card } from "@/components/ui/card";
import { PAGE_SEARCH } from "@/components/ui/search-field";
import { cn } from "@/lib/cn";

import { SEEKER_GUTTER } from "../gutter";
import { STAGE_COLOR, STAGE_ORDER } from "../stage-colors";
import { ViewSwitcher } from "./view-switcher";

/**
 * The Applications Tracker while the tracker loads (KAN-368). The page
 * awaits the scored tracker read before it draws anything, so without this
 * a click on the sidebar's row changed nothing until that read was done;
 * now the prefetched state below is drawn in the click's next frame
 * (../home/loading.tsx says why only the slow pages have one).
 *
 * It is the page's own frame (./page.tsx): the same width, which takes back
 * half the panel's gain on each side, the title and its line, the layout
 * switch (live: it moves the query in place, as on the page), then the
 * filter bar's search and dropdowns as bars at the widths the real row
 * shows them, and the board's columns with cards in a card's shape.
 *
 * A loading.tsx wraps everything under its folder, so this one also covers
 * ./[jobId]: a link to an application from outside the tracker (none today
 * but the archived Calendar's) would show this list's skeleton until the
 * application's own (./[jobId]/loading.tsx) takes over. From the tracker's
 * own rows, the only way in now, the application's skeleton shows at once.
 */
export default function ApplicationsLoading() {
  return (
    // The page's own wrapper classes (./page.tsx).
    <div className={cn("flex-1 py-6", SEEKER_GUTTER)}>
      <div role="status" className="flex flex-col gap-3">
        <span className="sr-only">Loading your applications</span>
        <div className="flex items-center justify-between gap-3">
          <Skeleton aria-hidden="true" className={cn("h-10 rounded-full", PAGE_SEARCH)} />
          <ViewSwitcher />
        </div>
        {/* Sort, then the dropdowns, which step out at the real row's own
            container widths (./filter-bar.tsx), so the bar holds the same
            ones. */}
        <div aria-hidden="true" className="@container flex items-center gap-2">
          <Skeleton className="h-9 w-36 shrink-0" />
          <Skeleton className="hidden h-9 w-36 @min-[30.5rem]:block" />
          <Skeleton className="hidden h-9 w-36 @min-[40rem]:block" />
          <Skeleton className="hidden h-9 w-36 @min-[49.5rem]:block" />
          <Skeleton className="hidden h-9 w-36 @min-[59rem]:block" />
          {/* All Filters and Table Settings: two round icon buttons. */}
          <Skeleton className="ml-auto size-9 shrink-0 rounded-full" />
          <Skeleton className="size-9 shrink-0 rounded-full" />
        </div>
      </div>

      <BoardSkeleton />
    </div>
  );
}

/** The board's columns, with cards in a card's shape. */
function BoardSkeleton() {
  return (
    <div aria-hidden="true" className="mt-4 overflow-hidden">
      <div
        className="grid items-start gap-3"
        style={{ gridTemplateColumns: `repeat(${STAGE_ORDER.length}, minmax(13.5rem, 1fr))` }}
      >
        {STAGE_ORDER.map((stage, column) => (
          <div key={stage} className={cn("rounded-card border p-2", STAGE_COLOR[stage].panel)}>
            <div className="flex items-center gap-2 px-1 pb-2">
              <Skeleton className="size-6 shrink-0 rounded-full" />
              <Skeleton className="h-4 w-24" />
            </div>
            <div className="flex flex-col gap-2">
              {Array.from({ length: Math.max(1, 4 - column) }, (_, i) => (
                <Card key={i} padding="sm" className="flex flex-col gap-1.5 p-2.5">
                  <div className="flex items-start gap-2.5">
                    <Skeleton className="rounded-control size-8 shrink-0" />
                    <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                      <Skeleton className="h-3.5 w-full" />
                      <Skeleton className="h-3 w-1/2" />
                    </span>
                  </div>
                  <Skeleton className="h-3 w-20" />
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
