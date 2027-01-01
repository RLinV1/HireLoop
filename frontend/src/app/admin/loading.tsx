import { Skeleton } from "@/components/shadcn/skeleton";
import { cn } from "@/lib/cn";

import { ADMIN_FRAME } from "./panel";

export default function AdminLoading() {
  return (
    <main className={cn("@container/main", ADMIN_FRAME)}>
      <p role="status" className="sr-only">
        Loading
      </p>
      <div aria-hidden="true">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <Skeleton className="h-8 w-48" />
          <Skeleton className="h-9 w-72 max-w-full rounded-full" />
        </div>
        <div className="mt-8 flex flex-col gap-8">
          <Skeleton className="rounded-card h-44" />
          <Skeleton className="rounded-card h-80" />
        </div>
      </div>
    </main>
  );
}
