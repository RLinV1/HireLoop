"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

import { cn } from "@/lib/cn";
import {
  CheckGlyph,
  DocumentsGlyph,
  AutoApplyGlyph,
  MatchGlyph,
  SparkleGlyph,
  TrackerGlyph,
} from "@/shared-ui/glyphs";

import { useLoopsHeld, useMediaQuery } from "./hooks";

/**
 * The Loop (the Orbit revamp, 2026-12-13): the home hero's figure. One
 * application travels a stadium-shaped track drawn like a sheet on the
 * drafting grid, stopping at the four products in the pipeline's order:
 * the resume is tailored to the job, the job is scored, the extension fills
 * the form (and stops for you to press Submit), and the tracker logs it.
 * Then the next job starts a new lap. It replaced the city (hero-city.tsx,
 * unmounted, its file kept).
 *
 * Light on purpose: one requestAnimationFrame loop that runs only while the
 * figure is on screen and the tab is visible, about 40 frames a second, no
 * libraries and no layout reads per frame (the track's geometry is worked out
 * by hand, `pointAt`). With reduced motion it is the finished frame, still.
 *
 * HireLoop sells quality, never volume (data.ts): the centre counts one
 * profile and no field typed twice, never applications sent.
 */

/** The jobs, one per lap. Real employers on scraper/boards.csv; the scores are made up. */
const JOBS = [
  { title: "Software Engineer Intern", company: "Stripe", tile: "#635bff", ink: "#fff", score: 91 },
  {
    title: "Product Engineer, New Grad",
    company: "Notion",
    tile: "#0e1320",
    ink: "#fff",
    score: 88,
  },
  {
    title: "Backend Engineer Intern",
    company: "Airtable",
    tile: "#fcb400",
    ink: "#0e1320",
    score: 84,
  },
  {
    title: "Software Engineer, Platform",
    company: "Lyft",
    tile: "#ff00bf",
    ink: "#fff",
    score: 93,
  },
] as const;

// The stage, in its own pixels: scaled as one piece to its box.
const SW = 1200;
const SH = 660;
const OX = 56; // the track's left inset inside the stage, so the cards at its ends fit
// The track: two straights joined by two half circles.
const L = 260; // the left half circle's centre
const R = 828; // the right one's
const T = 70;
const B = 480;
const RAD = (B - T) / 2;
const CY = T + RAD;
const STRAIGHT = R - L;
const ARC = Math.PI * RAD;
const LEN = 2 * STRAIGHT + 2 * ARC;
const PATH = `M${L} ${T} H${R} A${RAD} ${RAD} 0 0 1 ${R} ${B} H${L} A${RAD} ${RAD} 0 0 1 ${L} ${T} Z`;

/** The point at `s` along the track, clockwise from its top left. */
function pointAt(s: number): { x: number; y: number } {
  s = ((s % LEN) + LEN) % LEN;
  if (s < STRAIGHT) return { x: L + s, y: T };
  s -= STRAIGHT;
  if (s < ARC) {
    const a = s / RAD - Math.PI / 2;
    return { x: R + RAD * Math.cos(a), y: CY + RAD * Math.sin(a) };
  }
  s -= ARC;
  if (s < STRAIGHT) return { x: R - s, y: B };
  s -= STRAIGHT;
  const a = s / RAD + Math.PI / 2;
  return { x: L + RAD * Math.cos(a), y: CY + RAD * Math.sin(a) };
}

type Stop = "resume" | "match" | "apply" | "tracker";
/** Where each stop sits on the track, as a share of its length. */
const AT: Record<Stop, number> = { match: 0.16, apply: 0.4, tracker: 0.66, resume: 0.9 };
const ORDER: Stop[] = ["resume", "match", "apply", "tracker"];
const LAP = 10; // seconds
const DWELL = 1.3; // seconds the application rests at each stop
/** The time of the still frame: the end of the first lap, every stop done. */
const STILL = LAP - 0.5;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const easeOut = (x: number) => 1 - Math.pow(1 - clamp(x), 3);
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

/** Everything a frame shows, from the time. */
function frame(time: number) {
  const lap = Math.floor(time / LAP);
  const tl = time - lap * LAP;
  // Each stop's distance from the resume stop, where a lap starts.
  const offset = (k: Stop) => (AT[k] - AT.resume + 1) % 1;
  const travel = LAP - 4 * DWELL;
  const since: Partial<Record<Stop, number>> = {};
  let u = 0;
  let acc = 0;
  for (let i = 0; i < 4; i++) {
    const k = ORDER[i];
    const from = offset(k);
    const to = i < 3 ? offset(ORDER[i + 1]) : 1;
    const seg = (to - from) * travel;
    since[k] = (tl - acc) / DWELL;
    if (tl < acc + DWELL) {
      u = from;
      break;
    }
    acc += DWELL;
    if (tl < acc + seg) {
      u = from + (to - from) * easeInOut((tl - acc) / seg);
      break;
    }
    acc += seg;
    u = to;
  }
  const progress = (k: Stop) => since[k] ?? -1;
  const on = (k: Stop) => progress(k) >= 0 && progress(k) < 1.25;
  return {
    lap,
    dot: pointAt((AT.resume + u) * LEN),
    trail: u * LEN,
    job: JOBS[lap % JOBS.length],
    prev: JOBS[(lap + JOBS.length - 1) % JOBS.length],
    prev2: JOBS[(lap + JOBS.length - 2) % JOBS.length],
    progress,
    on,
  };
}

type Frame = ReturnType<typeof frame>;

/** The clock: frozen at the still frame unless the figure is moving. */
function useClock(run: boolean): number {
  const [time, setTime] = useState(STILL);
  const base = useRef(STILL);
  useEffect(() => {
    if (!run) return;
    let id = 0;
    let last = 0;
    const start = performance.now() - base.current * 1000;
    const tick = (now: number) => {
      id = requestAnimationFrame(tick);
      if (now - last < 24) return; // about 40 frames a second is plenty
      last = now;
      base.current = (now - start) / 1000;
      setTime(base.current);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [run]);
  return time;
}

export function TheLoop({ className }: { className?: string }) {
  const fig = useRef<HTMLElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number | null>(null);
  const [inView, setInView] = useState(false);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const held = useLoopsHeld();
  const time = useClock(inView && reduced === false && !held);
  const f = frame(time);

  useLayoutEffect(() => {
    const el = box.current;
    const whole = fig.current;
    if (!el || !whole) return;
    const measure = () => setScale(el.clientWidth / SW);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting));
    // The figure, not the scaled box: on a phone the box is not drawn.
    io.observe(whole);
    return () => {
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  const cards: Record<Stop, ReactNode> = {
    resume: <ResumeCard f={f} />,
    match: <MatchCard f={f} />,
    apply: <ApplyCard f={f} />,
    tracker: <TrackerCard f={f} />,
  };

  return (
    <figure
      ref={fig}
      className={cn("relative", className)}
      aria-label="One application goes round HireLoop's loop: your resume is tailored to the job, the job is scored, the form is filled for you to submit, and the tracker logs it."
    >
      {/* From sm up: the whole figure, scaled to its box. */}
      <div
        ref={box}
        aria-hidden="true"
        className="relative hidden w-full sm:block"
        style={{ aspectRatio: `${SW} / ${SH}` }}
      >
        <div
          className={cn(
            "absolute top-0 left-0 origin-top-left transition-opacity duration-300",
            scale === null && "opacity-0",
          )}
          style={{ width: SW, height: SH, transform: `scale(${scale ?? 1})` }}
        >
          <Track f={f} />
          {ORDER.map((k) => {
            const p = pointAt(AT[k] * LEN);
            return (
              <div
                key={k}
                className="absolute w-[236px] -translate-x-1/2 -translate-y-1/2"
                style={{ left: p.x + OX, top: p.y }}
              >
                <Card on={f.on(k)}>{cards[k]}</Card>
              </div>
            );
          })}
          <Centre f={f} />
        </div>
      </div>
      {/* On a phone the figure would be too small to read: the four cards,
          one under another, on the same clock. */}
      <div aria-hidden="true" className="mx-auto grid max-w-xs gap-3 sm:hidden">
        <NowApplying f={f} />
        {ORDER.map((k) => (
          <Card key={k} on={f.on(k)}>
            {cards[k]}
          </Card>
        ))}
      </div>
    </figure>
  );
}

function Track({ f }: { f: Frame }) {
  const start = AT.resume * LEN;
  // The trail runs from the resume stop to the dot, across the path's own
  // start when it has to.
  const dash = start + f.trail > LEN ? `${f.trail} ${LEN - f.trail}` : `${f.trail} ${LEN}`;
  return (
    <svg
      width={SW}
      height={SH}
      viewBox={`0 0 ${SW} ${SH}`}
      className="absolute inset-0 overflow-visible"
    >
      <defs>
        <linearGradient id="loop-trail" gradientUnits="userSpaceOnUse" x1="0" x2={SW}>
          <stop offset="0" stopColor="var(--color-brand-pale)" />
          <stop offset="1" stopColor="var(--color-brand)" />
        </linearGradient>
        <radialGradient id="loop-glow">
          <stop offset="0" stopColor="var(--color-mint)" stopOpacity=".9" />
          <stop offset="1" stopColor="var(--color-mint)" stopOpacity="0" />
        </radialGradient>
      </defs>
      <g transform={`translate(${OX} 0)`}>
        <path d={PATH} fill="none" stroke="var(--color-ink)" strokeOpacity=".12" strokeWidth="22" />
        <path d={PATH} fill="none" stroke="white" strokeWidth="20" />
        <path
          d={PATH}
          fill="none"
          stroke="var(--color-ink)"
          strokeOpacity=".3"
          strokeDasharray="2 10"
        />
        <path
          d={PATH}
          fill="none"
          stroke="url(#loop-trail)"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={dash}
          strokeDashoffset={-start}
        />
        <circle cx={f.dot.x} cy={f.dot.y} r="26" fill="url(#loop-glow)" />
        <circle
          cx={f.dot.x}
          cy={f.dot.y}
          r="8"
          fill="var(--color-mint)"
          stroke="var(--color-ink)"
          strokeWidth="2.5"
        />
      </g>
      <g className="fill-ink-meta font-mono" fontSize="11" letterSpacing="1.4">
        <path
          d={`M${OX + 70} ${SH - 18} V${SH - 6} M${OX + 1018} ${SH - 18} V${SH - 6} M${OX + 70} ${SH - 12} H${SW / 2 - 140} M${SW / 2 + 140} ${SH - 12} H${OX + 1018}`}
          className="stroke-ink-meta"
          fill="none"
        />
        <text x={SW / 2} y={SH - 8} textAnchor="middle">
          ONE PROFILE · EVERY APPLICATION
        </text>
        <text x={OX} y="14">
          FIG. 01 — THE LOOP
        </text>
        <text x={SW - OX} y="14" textAnchor="end">
          LAP {String(f.lap + 1).padStart(2, "0")} / ∞
        </text>
      </g>
    </svg>
  );
}

function Card({ on, children }: { on: boolean; children: ReactNode }) {
  return (
    <div
      className={cn(
        "border-border text-ink rounded-2xl border bg-white p-3.5 text-[13px] leading-snug transition-shadow duration-300",
        on
          ? "shadow-[0_0_0_3px_var(--color-brand),0_18px_40px_-14px_rgb(75_61_245/.45)]"
          : "shadow-[0_1px_2px_rgb(14_19_32/.05),0_18px_36px_-18px_rgb(14_19_32/.28)]",
      )}
    >
      {children}
    </div>
  );
}

const BLEND = {
  resume: "linear-gradient(160deg,#c9dcff,#9fb8ff 60%,#b7a8ff)",
  match: "linear-gradient(160deg,#c7f1de,#93dcc0 60%,#a9e3f0)",
  apply: "linear-gradient(160deg,#ffeec7,#ffd68f 60%,#ffc4a8)",
  tracker: "linear-gradient(160deg,#ffd3ea,#f4a8d3 60%,#c8b2ff)",
} as const;

function CardHead({
  stop,
  n,
  icon,
  children,
}: {
  stop: Stop;
  n: string;
  icon: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mb-2.5 flex items-center gap-2 text-[12.5px] font-semibold">
      <span
        className="grid size-6 flex-none place-items-center rounded-[7px] [--glyph-accent:var(--color-ink)]"
        style={{ background: BLEND[stop] }}
      >
        {icon}
      </span>
      {children}
      <span className="text-ink-meta ml-auto font-mono text-[10.5px] tracking-widest">{n}</span>
    </div>
  );
}

function ResumeCard({ f }: { f: Frame }) {
  const r = f.progress("resume");
  return (
    <>
      <CardHead stop="resume" n="01" icon={<DocumentsGlyph className="size-[15px]" />}>
        Resume
      </CardHead>
      <p className="mb-0.5 text-xs font-semibold">Alex Morgan</p>
      {[0.92, 0.7, 0.84, 0.55].map((w, i) => (
        <div
          key={i}
          className="bg-well relative my-1.5 h-[7px] overflow-hidden rounded"
          style={{ width: `${w * 100}%` }}
        >
          <b
            className="bg-brand-pale absolute inset-y-0 left-0 rounded"
            style={{ width: `${easeOut(r * 1.4 - i * 0.25) * 100}%` }}
          />
        </div>
      ))}
      <span className="bg-brand-tint text-brand-ink mt-2 inline-flex h-[22px] items-center gap-1 rounded-full px-2 text-[11px] font-medium">
        <SparkleGlyph className="size-3" />
        Tailored for {f.job.company}
      </span>
    </>
  );
}

function MatchCard({ f }: { f: Frame }) {
  const m = easeOut(f.progress("match"));
  const pct = Math.round(f.job.score * m);
  const C = 2 * Math.PI * 20;
  return (
    <>
      <CardHead stop="match" n="02" icon={<MatchGlyph className="size-[15px]" />}>
        Job match
      </CardHead>
      <div className="flex items-center gap-3">
        <svg width="52" height="52" viewBox="0 0 52 52" className="flex-none">
          <circle cx="26" cy="26" r="20" fill="none" className="stroke-well" strokeWidth="6" />
          <circle
            cx="26"
            cy="26"
            r="20"
            fill="none"
            className="stroke-positive"
            strokeWidth="6"
            strokeLinecap="round"
            strokeDasharray={`${(C * pct) / 100} ${C}`}
            strokeOpacity={pct > 0 ? 1 : 0}
            transform="rotate(-90 26 26)"
          />
          <text
            x="26"
            y="30.5"
            textAnchor="middle"
            className="fill-ink"
            fontSize="13"
            fontWeight="700"
          >
            {pct}
          </text>
        </svg>
        <div className="min-w-0">
          <p className="truncate text-[12.5px] font-semibold">{f.job.title}</p>
          <p className="text-ink-meta text-xs">
            {f.job.company} · {m > 0.95 ? "Excellent match" : "Scoring…"}
          </p>
        </div>
      </div>
    </>
  );
}

const FIELDS = [
  ["Name", "Alex Morgan"],
  ["Email", "alex@example.com"],
  ["School", "Northview University"],
] as const;

function ApplyCard({ f }: { f: Frame }) {
  const a = f.progress("apply");
  return (
    <>
      <CardHead stop="apply" n="03" icon={<AutoApplyGlyph className="size-[15px]" />}>
        Auto fill
      </CardHead>
      {FIELDS.map(([label, value], i) => {
        const x = (a - i * 0.28) / 0.28;
        const typed = Math.max(0, Math.min(value.length, Math.floor(x * value.length)));
        const done = x >= 1;
        return (
          <div
            key={label}
            className={cn(
              "my-1.5 flex h-7 items-center gap-2 rounded-lg border px-2 text-xs",
              done ? "border-[#9be8cb] bg-[#effcf6]" : "border-border",
            )}
          >
            <span className="text-ink-meta w-[52px] flex-none text-[11px]">{label}</span>
            <span className="truncate">{value.slice(0, typed)}</span>
            {!done && x > 0 && (
              <span className="bg-brand -ml-1.5 inline-block h-[13px] w-[1.5px]" />
            )}
            {done && (
              <span className="bg-positive ml-auto grid size-4 flex-none place-items-center rounded-full text-white [--glyph-accent:white]">
                <CheckGlyph className="size-[11px]" />
              </span>
            )}
          </div>
        );
      })}
      <p className="text-ink-meta mt-1.5 text-[11px]">You review it and press Submit.</p>
    </>
  );
}

function TrackerCard({ f }: { f: Frame }) {
  const t = easeOut(f.progress("tracker"));
  const row = (job: (typeof JOBS)[number], stage: string, tone: string) => (
    <div className="border-border-subtle flex items-center gap-2 border-t py-1.5 text-xs whitespace-nowrap">
      <b className="font-semibold">{job.company}</b>
      <span className="text-ink-meta min-w-0 truncate">{job.title.split(",")[0]}</span>
      <span
        className={cn("ml-auto rounded-full px-[7px] py-0.5 text-[10.5px] font-semibold", tone)}
      >
        {stage}
      </span>
    </div>
  );
  return (
    <>
      <CardHead stop="tracker" n="04" icon={<TrackerGlyph className="size-[15px]" />}>
        Tracker
      </CardHead>
      {row(f.prev2, "Interview", "bg-[#fff4dc] text-[#9a5f00]")}
      {row(f.prev, "Applied", "bg-[#e3f8ef] text-[#0b6e4f]")}
      {t <= 0.02 ? (
        <div className="border-border-subtle flex items-center gap-2 border-t py-1.5">
          <span className="h-[18px] flex-1 rounded-md border border-dashed border-[#d5d9e1]" />
          <span className="bg-well text-ink-meta rounded-full px-[7px] py-0.5 text-[10.5px] font-semibold">
            Next
          </span>
        </div>
      ) : (
        <div style={{ opacity: t, transform: `translateY(${(1 - t) * 8}px)` }}>
          {row(f.job, "Applied", "bg-[#e3f8ef] text-[#0b6e4f]")}
        </div>
      )}
    </>
  );
}

function NowApplying({ f }: { f: Frame }) {
  return (
    <div className="text-center">
      <p className="text-ink-meta mb-2.5 font-mono text-[11px] tracking-[0.14em] uppercase">
        Now applying
      </p>
      <div className="border-border inline-flex max-w-full items-center gap-2.5 rounded-[14px] border bg-white py-2 pr-3.5 pl-2">
        <span
          className="grid size-6 flex-none place-items-center rounded-[7px] text-xs font-bold"
          style={{ background: f.job.tile, color: f.job.ink }}
        >
          {f.job.company[0]}
        </span>
        <span className="truncate text-sm font-semibold">{f.job.title}</span>
        <span className="text-ink-meta text-sm">{f.job.company}</span>
      </div>
    </div>
  );
}

function Centre({ f }: { f: Frame }) {
  return (
    <div className="absolute top-1/2 left-1/2 w-[460px] -translate-x-1/2 -translate-y-[62%] text-center">
      <NowApplying f={f} />
      <div className="mt-5 flex justify-center gap-9">
        {[
          ["1", "profile, set up once"],
          ["0", "fields typed twice"],
        ].map(([n, label]) => (
          <div key={label}>
            <p className="font-display text-ink text-[44px] leading-none font-medium tracking-[-0.03em]">
              {n}
            </p>
            <p className="text-ink-meta mt-1.5 text-xs">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
