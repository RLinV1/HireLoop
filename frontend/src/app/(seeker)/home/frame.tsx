import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

import { SEEKER_GUTTER } from "../gutter";
import { RangeSwitch } from "./range-switch";

/**
 * Home's frame: the page's width and gutters, the range switch, the numbers'
 * grid, then Top Matches and Activity. The greeting is in the top bar
 * (../layout.tsx). The page (./page.tsx) fills it with what it read and
 * ./loading.tsx with skeletons, so the two are one layout by construction:
 * the loading state is replaced by the page without a pixel moving, which
 * two copies of this markup would not keep for long.
 *
 * Every seeker page's spacing (KAN-821): 24px under the bar (`py-6`) and
 * 24px between groups (`gap-6`), set here once, so a card passes no margin
 * of its own. Home was 20px under the bar, 20px to the numbers and 16px
 * between cards, so the page jumped against the others in the sidebar.
 */
export function HomeFrame({
  installedToast,
  tiles,
  topMatches,
  activity,
}: {
  /** The extension's one-time "installed" toast (./installed-toast.tsx,
   *  KAN-864); draws nothing itself, so ./loading.tsx passes none. */
  installedToast?: ReactNode;
  /** The four numbers, each a cell of the grid. */
  tiles: ReactNode;
  topMatches: ReactNode;
  activity: ReactNode;
}) {
  return (
    <div
      className={cn(
        "max-w-dashboard mx-auto flex w-full flex-1 flex-col gap-6 py-6",
        SEEKER_GUTTER,
      )}
    >
      {installedToast}

      <header className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-heading text-ink">Job search overview</h2>
        <RangeSwitch />
      </header>

      <section
        aria-label="Job search statistics"
        className="bg-brand-tint border-rail-border rounded-card [&>*]:border-rail-border [&>*:nth-child(-n+2)]:max-@4xl/main:border-b [&>*:nth-child(even)]:max-@4xl/main:border-l grid grid-cols-2 overflow-hidden border @4xl/main:grid-cols-4 @4xl/main:[&>*+*]:border-l"
      >
        {tiles}
      </section>

      {topMatches}
      {activity}
    </div>
  );
}
