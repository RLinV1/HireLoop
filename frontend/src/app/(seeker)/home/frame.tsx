import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

import { SEEKER_GUTTER } from "../gutter";
import { RangeSwitch } from "./range-switch";

/**
 * Home's frame: the page's width and gutters, the range switch, the numbers'
 * grid, then Top Matches beside the profile and Activity, so a computer
 * shows all of it without scrolling (the user's ask, 2026-12-25). The greeting is in the top bar
 * (../layout.tsx). The page (./page.tsx) fills it with what it read and
 * ./loading.tsx with skeletons, so the two are one layout by construction:
 * the loading state is replaced by the page without a pixel moving, which
 * two copies of this markup would not keep for long.
 *
 * Every seeker page's spacing (KAN-821): 24px under the bar (`py-6`) and
 * 16px between groups, set here once, so a card passes no margin
 * of its own. Home was 20px under the bar, 20px to the numbers and 16px
 * between cards, so the page jumped against the others in the sidebar.
 */
export function HomeFrame({
  installedToast,
  followUps,
  tiles,
  topMatches,
  profile,
  activity,
  desktop,
}: {
  /** The extension's one-time "installed" toast (./installed-toast.tsx,
   *  KAN-864); draws nothing itself, so ./loading.tsx passes none. */
  installedToast?: ReactNode;
  followUps?: ReactNode;
  /** The four numbers, each a cell of the grid. */
  tiles: ReactNode;
  topMatches: ReactNode;
  profile: ReactNode;
  activity: ReactNode;
  desktop?: ReactNode;
}) {
  return (
    <div
      className={cn(
        "max-w-dashboard mx-auto flex w-full flex-1 flex-col gap-4 py-6",
        SEEKER_GUTTER,
      )}
    >
      {installedToast}

      <header className="flex flex-wrap items-center justify-end gap-3">
        {followUps}
        {/* Find Jobs sat beside it until KAN-261: the sidebar's Jobs row and
            the Excellent Matches tile already lead there. */}
        <RangeSwitch />
      </header>

      <div className="grid grid-cols-2 gap-4 @4xl/main:grid-cols-4">{tiles}</div>

      <div className="grid gap-4 @max-4xl/main:items-start @4xl/main:flex-1 @4xl/main:grid-cols-[minmax(0,1fr)_17rem] @6xl/main:grid-cols-[minmax(0,1fr)_21rem]">
        {topMatches}
        <div className="flex min-w-0 flex-col gap-4">
          {profile}
          {activity}
        </div>
      </div>

      {desktop}
    </div>
  );
}
