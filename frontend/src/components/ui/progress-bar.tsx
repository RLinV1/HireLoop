import { cn } from "@/lib/cn";

/** The app's loading bar: a brand fill on a faint track. With no `value` it
 *  is work of unknown length: a brand glint runs along the track. */
export function ProgressBar({
  value,
  label,
  className,
}: {
  /** 0 to 100. */
  value?: number;
  label: string;
  className?: string;
}) {
  const known = value !== undefined;
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={known ? value : undefined}
      className={cn("bg-brand-tint relative h-2 w-full overflow-hidden rounded-full", className)}
    >
      <div
        className={cn(
          "bg-brand absolute inset-y-0 left-0 rounded-full",
          known ? "transition-[width] duration-300 ease-out" : "animate-loading-bar w-2/5",
        )}
        style={known ? { width: `${value}%` } : undefined}
      />
    </div>
  );
}
