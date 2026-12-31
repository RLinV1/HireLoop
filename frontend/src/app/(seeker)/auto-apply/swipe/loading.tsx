import { Skeleton } from "@/components/shadcn/skeleton";
import { Card } from "@/components/ui/card";

export default function SwipeLoading() {
  return (
    <div role="status" className="flex w-full flex-col items-center gap-3">
      <span className="sr-only">Loading your matches</span>
      <Skeleton aria-hidden="true" className="h-4 w-56 max-w-full" />
      <Card
        padding="none"
        aria-hidden="true"
        className="mb-6 h-[clamp(20rem,100dvh-21rem,52rem)] w-full max-w-6xl overflow-hidden"
      >
        <div className="flex flex-col gap-4 p-6">
          <div className="flex items-center gap-3">
            <Skeleton className="rounded-card size-12 shrink-0" />
            <div className="flex min-w-0 flex-1 flex-col gap-2">
              <Skeleton className="h-5 w-64 max-w-full" />
              <Skeleton className="h-4 w-40 max-w-full" />
            </div>
          </div>
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-11/12" />
          <Skeleton className="h-4 w-4/5" />
        </div>
      </Card>
      <div aria-hidden="true" className="flex items-start gap-6">
        {Array.from({ length: 3 }, (_, i) => (
          <Skeleton key={i} className="size-14 rounded-full" />
        ))}
      </div>
    </div>
  );
}
