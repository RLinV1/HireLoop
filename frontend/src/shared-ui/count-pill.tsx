import { cn } from "./cn.ts";

export function CountPill({ count, className }: { count: number; className?: string }) {
  return (
    <span
      className={cn(
        "bg-inert-tint text-note text-ink-muted rounded-full px-1.5 font-medium tabular-nums",
        className,
      )}
    >
      {count.toLocaleString("en-US")}
    </span>
  );
}
