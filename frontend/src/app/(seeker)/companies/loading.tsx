import { Skeleton } from "@/components/shadcn/skeleton";
import { cn } from "@/lib/cn";

import { SEEKER_GUTTER } from "../gutter";
import { JobsTabs } from "../jobs/jobs-tabs";

export default function CompaniesLoading() {
  return (
    <div className={cn("max-w-feed mx-auto w-full flex-1 py-6", SEEKER_GUTTER)}>
      <JobsTabs view="companies" className="mb-4" />
      <p role="status" className="sr-only">
        Loading companies
      </p>
      <Skeleton className="h-10 w-full max-w-80 rounded-full" />
      <div
        aria-hidden="true"
        className="mt-4 grid gap-3 @xl/main:grid-cols-2 @4xl/main:grid-cols-3"
      >
        {Array.from({ length: 12 }, (_, i) => (
          <Skeleton key={i} className="rounded-card h-20" />
        ))}
      </div>
    </div>
  );
}
