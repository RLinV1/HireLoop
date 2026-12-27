import type { CSSProperties } from "react";

import { Scene } from "./scene";
import { at } from "./scene-at";

/**
 * Behind the home page's get started (closing-cta.tsx, 2026-12-13): two
 * faint orbits, the loop in HireLoop's name drawn large, each with one dot
 * going round it (sc-orbit, a `Scene` of its own), slowly and in opposite
 * directions. Still with reduced motion: the dots rest where they start.
 * A fixed 960 by 360 box, centred, so the dots' paths (CSS offset-path,
 * in the box's pixels) match the drawn rings; the panel clips it on a phone.
 */
const OUTER = "M50 180 A430 140 0 1 1 910 180 A430 140 0 1 1 50 180 Z";
const INNER = "M150 180 A330 100 0 1 0 810 180 A330 100 0 1 0 150 180 Z";

export function ClosingOrbit() {
  return (
    <Scene
      loop={22}
      className="pointer-events-none absolute top-1/2 left-1/2 -z-10 h-[360px] w-[960px] -translate-x-1/2 -translate-y-1/2"
    >
      <svg viewBox="0 0 960 360" className="absolute inset-0 size-full" fill="none">
        <path d={OUTER} className="stroke-ink/10" strokeWidth="1.25" />
        <path d={INNER} className="stroke-ink/10" strokeWidth="1.25" strokeDasharray="3 6" />
      </svg>
      <Dot path={OUTER} from="12%" />
      <Dot path={INNER} from="58%" loop="30s" small />
    </Scene>
  );
}

function Dot({
  path,
  from,
  loop,
  small = false,
}: {
  path: string;
  from: string;
  loop?: string;
  small?: boolean;
}) {
  return (
    <span
      className={
        small
          ? "sc sc-orbit bg-brand/60 absolute top-0 left-0 size-2 rounded-full"
          : "sc sc-orbit bg-brand absolute top-0 left-0 size-3 rounded-full shadow-[0_0_0_5px_rgb(99_91_255/.15)]"
      }
      style={
        {
          offsetPath: `path("${path}")`,
          offsetRotate: "0deg",
          offsetDistance: from,
          "--from": from,
          ...(loop ? { "--loop": loop } : {}),
          ...at(0),
        } as CSSProperties
      }
    />
  );
}
