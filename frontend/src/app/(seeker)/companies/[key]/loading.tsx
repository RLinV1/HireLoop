import { Skeleton } from "@/components/shadcn/skeleton";
import { cn } from "@/lib/cn";

import { SEEKER_GUTTER } from "../../gutter";
import { ListingsSkeleton } from "../../jobs/listing-card";

export default function CompanyLoading() {
  return (
    <div className={cn("max-w-feed mx-auto w-full flex-1 py-6", SEEKER_GUTTER)}>
      <p role="status" className="sr-only">
        Loading company
      </p>
      <Skeleton className="rounded-card mb-4 h-24 w-full" />
      <ListingsSkeleton />
    </div>
  );
}
