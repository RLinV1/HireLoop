"use client";

import { StatTile, StatTileSkeleton } from "@/components/stat-tile";

import type { HomeStat, StatKey } from "./data";
import { RANGES, type RangeKey } from "./range";
import { useRange } from "./range-switch";

/** The tiles' order, for the skeleton: getHeadline's order in ./data.ts. */
const STAT_ORDER: StatKey[] = ["strongMatches", "saved", "applied", "interviewing"];

/**
 * The headline numbers for the range in the URL, four cells of one tinted
 * band across the top of Home (frame.tsx, 2026-12-12). It is handed every
 * range's figures and picks one in the browser, so moving the range switch
 * counts each figure to its new value at once (AnimatedNumber) rather than
 * after the server has drawn the page again.
 *
 * Each is the app's one stat tile (components/stat-tile.tsx, KAN-828) in its
 * `summary` form: the figure first in brand ink, then its label. The four
 * per-stage chips (KAN-423) gave way to one band, so Home reads as a single
 * summary rather than four coloured boxes.
 *
 * EVERY TILE IS A LINK (KAN-342): a click anywhere on a tile opens the page
 * that lists what it counts (the Applications list filtered to its stage,
 * or the Jobs page in Best Match order).
 */
export function Headline({ stats }: { stats: Record<RangeKey, HomeStat[]> }) {
  const range = useRange();
  const { period, note } = RANGES.find((option) => option.key === range)!;

  // A fragment, not a wrapper: each number is its own tile on the page's grid.
  return (
    <>
      {stats[range].map((stat) => {
        const change =
          stat.value !== null && stat.previous !== null && period
            ? stat.value - stat.previous
            : null;

        return (
          <StatTile
            key={stat.key}
            href={stat.href}
            label={stat.label}
            on="summary"
            value={stat.value}
            suffix={stat.suffix}
            delta={
              change === null || !period ? undefined : { value: change, period, upIsGood: true }
            }
            note={stat.note ?? (stat.value === null ? "Couldn't load" : note)}
          />
        );
      })}
    </>
  );
}

/**
 * The four numbers while they load (page.tsx streams them in their own
 * <Suspense>, and ./loading.tsx draws the page with these): each the
 * tile's own skeleton, with the chip's 36px row, so the grid holds its
 * height and nothing under it moves when the figures land. A fragment, as
 * Headline is: each tile is a cell of the page's grid.
 *
 * A streamed tile mounts with its figure, and AnimatedNumber prints a first
 * value as it is, so nothing counts up from 0 when the numbers arrive.
 */
export function HeadlineSkeleton() {
  return (
    <>
      {STAT_ORDER.map((key) => (
        <StatTileSkeleton key={key} on="summary" />
      ))}
    </>
  );
}
