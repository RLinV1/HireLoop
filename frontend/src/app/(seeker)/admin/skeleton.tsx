import { Skeleton } from "@/components/shadcn/skeleton";
import { Card } from "@/components/ui/card";

export function AdminSkeleton() {
  return (
    <>
      <p role="status" className="sr-only">
        Loading
      </p>
      <Card padding="none" aria-hidden="true" className="overflow-hidden">
        <ul className="divide-border-subtle divide-y">
          {Array.from({ length: 6 }, (_, i) => (
            <li key={i} className="flex items-center gap-3 px-4 py-3">
              <Skeleton className="size-7 shrink-0 rounded-full" />
              <span className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-48 max-w-full" />
                <Skeleton className="h-3 w-28 max-w-full" />
              </span>
              <Skeleton className="h-6 w-20 shrink-0 rounded-full" />
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
