"use client";

import { Popover, PopoverContent, PopoverTrigger } from "@/components/shadcn/popover";
import IntentLink from "@/components/intent-link";
import { Badge } from "@/components/ui/badge";

import { formatPosted } from "./format";
import type { Opening } from "./openings";

/**
 * "4 Openings" on a job card that stands for several openings of one job on
 * its board (#729, ./openings): a press, a tap or a hover opens the openings,
 * each with when it went up and its posting number, and each opens its own
 * page, where Apply, Save and Not Interested act on that one posting. The
 * card's own buttons act on the opening it shows, marked Shown here.
 *
 * Above the card's click layer (`relative z-2`, components/job-posting-card),
 * as the places' "+2 more" is (components/places-value.tsx), so a press opens
 * the list, not the job.
 */
export function OpeningsButton({
  openings,
  total,
  shown,
}: {
  openings: Opening[];
  total: number;
  /** The id of the opening the card shows. */
  shown: string;
}) {
  const unnamed = total - openings.length;
  return (
    <Popover>
      <PopoverTrigger
        openOnHover
        delay={150}
        aria-label={`${total} openings of this job`}
        className="focus-visible:ring-brand-ring relative z-2 cursor-pointer rounded-full focus-visible:ring-2 focus-visible:outline-none"
      >
        <Badge variant="status" tone="brand">
          {total} Openings
        </Badge>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto max-w-80 gap-1.5 p-3">
        <p className="text-note text-ink-meta">
          This board lists this job {total} times. Pick the one to apply to.
        </p>
        <ul className="flex max-h-72 flex-col gap-1 overflow-y-auto">
          {openings.map((opening) => (
            <li key={opening.id}>
              <IntentLink
                href={`/jobs/${encodeURIComponent(opening.id)}`}
                aria-current={opening.id === shown ? "true" : undefined}
                className="text-body text-ink hover:text-brand focus-visible:ring-brand-ring flex items-baseline justify-between gap-3 rounded-xs py-0.5 focus-visible:ring-2 focus-visible:outline-none"
              >
                <span>
                  {opening.posted_at
                    ? `Posted ${formatPosted(opening.posted_at)}`
                    : "Post date not listed"}
                  {opening.number && <span className="text-ink-meta"> · {opening.number}</span>}
                </span>
                {opening.id === shown && <span className="text-note text-ink-meta">Shown</span>}
              </IntentLink>
            </li>
          ))}
        </ul>
        {unnamed > 0 && (
          <p className="text-note text-ink-meta">
            {unnamed} more {unnamed === 1 ? "opening" : "openings"} not listed here.
          </p>
        )}
      </PopoverContent>
    </Popover>
  );
}
