"use client";

import { CheckIcon, FileTextIcon } from "@phosphor-icons/react/ssr";
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";

import { SparkleIcon } from "@/components/sparkle-icon";
import { cn } from "@/lib/cn";
import { matchColor } from "@/lib/match";

import { FaviconLogo } from "./favicon-logo";
import { useLoopsHeld, useMediaQuery } from "./hooks";
import { AnswerIcon, FillIcon, MatchIcon, TailorIcon, TrackIcon } from "./loop-icons";
import { RINGS } from "./ring-shape";
import { useScene3D } from "./use-scene-3d";

const STEP_MS = 4200;

const STEPS = [
  {
    name: "Find",
    Icon: MatchIcon,
    line: "Find jobs that fit you",
    does: "New postings, each scored against your resume.",
  },
  {
    name: "Tailor",
    Icon: TailorIcon,
    line: "Reword your resume",
    does: "Your real experience, in the words the job uses.",
  },
  {
    name: "Fill",
    Icon: FillIcon,
    line: "Skip the retyping",
    does: "The extension puts your details in the form.",
  },
  {
    name: "Answer",
    Icon: AnswerIcon,
    line: "Start from a draft",
    does: "AI drafts the written questions. You edit them.",
  },
  {
    name: "Track",
    Icon: TrackIcon,
    line: "Know where you stand",
    does: "Every stage and interview date in one place.",
  },
] as const;

const JOBS = [
  {
    title: "Software Engineer Intern",
    company: "Stripe",
    domain: "stripe.com",
    score: 91,
    skills: ["React", "TypeScript"],
    answer: [
      "I built a budgeting app, and its payment form was the hardest part.",
      "One unclear field made people give up. I want to fix that for everyone.",
    ],
    bullets: [
      ["Built a budgeting web app", "Built a budgeting app in React and TypeScript"],
      ["Fixed bugs for users", "Fixed 12 payment bugs that users reported"],
    ],
  },
  {
    title: "Data Science Intern",
    company: "Databricks",
    domain: "databricks.com",
    score: 89,
    skills: ["Python", "SQL"],
    answer: [
      "I modeled city transit data for a class, one slow query at a time.",
      "I want to learn how to do that when the data is a thousand times bigger.",
    ],
    bullets: [
      ["Did a class data project", "Modeled city transit data in Python and SQL"],
      ["Made some charts", "Charted ride delays for a class of 40"],
    ],
  },
  {
    title: "Frontend Engineer Intern",
    company: "Figma",
    domain: "figma.com",
    score: 84,
    skills: ["React", "Accessibility"],
    answer: [
      "I built a component library and tested every piece with a keyboard.",
      "I want to make tools that everyone on a team can use.",
    ],
    bullets: [
      ["Made buttons for a project", "Built an accessible component library"],
      ["Wrote some tests", "Tested every component with a keyboard"],
    ],
  },
] as const;

type Job = (typeof JOBS)[number];

const wait = (seconds: number): CSSProperties => ({ animationDelay: `${seconds}s` });

export function TheLoop() {
  const root = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const tilt = useRef<HTMLDivElement>(null);
  const stop = useRef(0);
  const wide = useMediaQuery("(min-width: 48rem)");
  const [turn, setTurn] = useState(0);
  const [inView, setInView] = useState(false);
  const [resting, setResting] = useState(false);
  const reduced = useMediaQuery("(prefers-reduced-motion: reduce)");
  const held = useLoopsHeld();
  const run = inView && !resting && !held && reduced === false;

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const io = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), {
      threshold: 0.35,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (!run) return;
    const id = window.setTimeout(() => setTurn((n) => n + 1), STEP_MS);
    return () => window.clearTimeout(id);
  }, [run, turn]);

  useEffect(() => {
    stop.current = turn / STEPS.length;
  }, [turn]);

  const scene = useCallback(async () => {
    const { ringScene } = await import("./scenes-3d");
    return (canvas: HTMLCanvasElement) =>
      ringScene(canvas, wide ? RINGS.wide : RINGS.phone, () => stop.current);
  }, [wide]);
  useScene3D(stage, surface, wide === null ? null : scene, tilt);

  const step = turn % STEPS.length;
  const lap = Math.floor(turn / STEPS.length);
  const job = JOBS[lap % JOBS.length];

  return (
    <figure
      ref={root}
      className="loop"
      aria-label="How one application goes round HireLoop"
      onPointerEnter={(event) => event.pointerType === "mouse" && setResting(true)}
      onPointerLeave={(event) => event.pointerType === "mouse" && setResting(false)}
      onFocus={() => setResting(true)}
      onBlur={() => setResting(false)}
    >
      <div ref={stage} className="loop-stage">
        <div className="loop-track" aria-hidden="true" />
        <div ref={surface} className="loop-ring" aria-hidden="true" />
        <div ref={tilt} className="loop-tilt">
          <div className="loop-stops" aria-hidden="true">
            <span
              className="loop-stop loop-marker"
              data-step={step}
              style={{ "--lap": lap } as CSSProperties}
            />
            {STEPS.map(({ name, Icon }, i) => (
              <span key={name} className="loop-stop" data-step={i}>
                <Icon className="loop-icon" />
              </span>
            ))}
          </div>
          <ol className="loop-steps">
            {STEPS.map((item, i) => (
              <li key={item.name} style={{ "--step": i } as CSSProperties}>
                <button
                  type="button"
                  aria-current={i === step ? "step" : undefined}
                  onClick={() =>
                    setTurn((n) => n + ((i - (n % STEPS.length) + STEPS.length) % STEPS.length))
                  }
                >
                  {item.name}
                </button>
              </li>
            ))}
          </ol>
          <div className="loop-core" aria-hidden="true">
            <div>
              <p key={job.title} className="play-in text-ink-meta text-xs md:text-lg">
                {job.title}, <span className="whitespace-nowrap">{job.company}</span>
              </p>
              <p
                key={turn}
                className="play-in font-display text-ink mt-1 text-2xl leading-[1.15] font-medium tracking-[-0.015em] text-balance [word-spacing:0.05em] md:mt-3 md:text-[2.625rem]"
              >
                {STEPS[step].line}
              </p>
              <p
                key={`${turn}-does`}
                className="play-in text-ink-muted mt-1.5 text-xs leading-snug text-pretty md:mt-4 md:text-lg"
                style={wait(0.15)}
              >
                {STEPS[step].does}
              </p>
            </div>
            <div key={turn} className="loop-scene">
              {step === 0 && <Find job={job} />}
              {step === 1 && <Tailor job={job} />}
              {step === 2 && <Fill job={job} />}
              {step === 3 && <Answer job={job} />}
              {step === 4 && <Track job={job} />}
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}

const CARD =
  "bg-panel w-full rounded-xl p-3 shadow-[0_0_0_1px_var(--mk-hairline),0_12px_28px_-16px_rgb(15_23_42/0.3)] md:p-5";

function JobLine({ job, note }: { job: Job; note: string }) {
  return (
    <div className="flex items-center gap-2 md:gap-3">
      <FaviconLogo domain={job.domain} className="size-6 flex-none md:size-9" />
      <p className="text-ink truncate text-xs font-semibold md:text-base">{job.company}</p>
      <p className="text-ink-meta ml-auto flex-none text-[11px] md:text-sm">{note}</p>
    </div>
  );
}

function Find({ job }: { job: Job }) {
  const ranked = JOBS;
  return (
    <ul className="grid w-full grid-cols-[minmax(0,1fr)] gap-2 md:gap-3">
      {ranked.map((item, i) => (
        <li
          key={item.company}
          className={cn(CARD, "play-in", item === job && "ring-brand ring-2")}
          style={wait(0.2 + i * 0.25)}
        >
          <div className="flex items-center gap-2 md:gap-3">
            <FaviconLogo domain={item.domain} className="size-6 flex-none md:size-9" />
            <div className="min-w-0">
              <p className="text-ink truncate text-xs font-semibold md:text-base">{item.company}</p>
              <p className="text-ink-meta truncate text-[11px] md:text-sm">{item.title}</p>
            </div>
            <p className="text-ink ml-auto flex flex-none items-center gap-1.5 text-xs font-semibold tabular-nums md:text-lg">
              <span
                className="size-2 rounded-full md:size-2.5"
                style={{ background: matchColor(item.score) }}
              />
              {item.score}%
            </p>
          </div>
          {item === job && (
            <p className="text-positive-ink mt-2 flex flex-wrap gap-x-3 text-[11px] font-medium md:text-sm">
              {item.skills.map((skill) => (
                <span key={skill} className="flex items-center gap-1">
                  <CheckIcon weight="bold" className="size-3 md:size-3.5" />
                  {skill}
                </span>
              ))}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

function Tailor({ job }: { job: Job }) {
  return (
    <div className={CARD}>
      <JobLine job={job} note="Your resume" />
      <div className="mt-2.5 grid gap-2 md:mt-4 md:gap-3.5">
        {job.bullets.map(([before, after], i) => (
          <div key={before}>
            <p className="text-ink-meta text-[11px] md:text-sm">
              <span className="play-strike" style={wait(0.5 + i * 1.1)}>
                {before}
              </span>
            </p>
            <p
              className="play-wipe text-ink bg-brand-tint mt-1 rounded-md px-2 py-1 text-xs leading-snug font-semibold md:px-3 md:py-2 md:text-base"
              style={wait(0.9 + i * 1.1)}
            >
              {after}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

const FIELDS = [
  ["Name", "Alex Morgan"],
  ["Email", "alex@example.com"],
  ["School", "Northview College"],
] as const;

function Fill({ job }: { job: Job }) {
  return (
    <div className={CARD}>
      <JobLine job={job} note="Application" />
      <div className="mt-2.5 grid gap-1.5 md:mt-4 md:gap-2.5">
        {FIELDS.map(([label, value], i) => (
          <div
            key={label}
            className="ring-border-strong flex h-8 items-center rounded-md px-2 text-[11px] ring-1 md:h-11 md:px-3 md:text-base"
          >
            <span className="text-ink-meta w-11 flex-none md:w-18">{label}</span>
            <span className="play-wipe text-ink truncate font-medium" style={wait(0.5 + i * 0.5)}>
              {value}
            </span>
            <CheckIcon
              weight="bold"
              className="play-in text-positive-ink ml-auto size-3 flex-none md:size-4"
              style={wait(0.9 + i * 0.5)}
            />
          </div>
        ))}
        <p
          className="play-in text-ink bg-positive-tint flex items-center gap-1.5 rounded-md px-2 py-1.5 text-[11px] font-medium md:px-3 md:py-2.5 md:text-base"
          style={wait(2.2)}
        >
          <FileTextIcon className="text-positive-ink size-3.5 flex-none md:size-5" />
          <span className="truncate">Alex_Morgan.pdf attached</span>
        </p>
      </div>
    </div>
  );
}

function Answer({ job }: { job: Job }) {
  return (
    <div className={CARD}>
      <p className="text-ink text-xs font-semibold md:text-lg">Why {job.company}?</p>
      <div className="ring-border-strong text-ink mt-2 grid gap-1.5 rounded-lg p-2 text-xs leading-snug ring-1 md:mt-3 md:gap-2.5 md:p-3.5 md:text-base">
        {job.answer.map((line, i) => (
          <p key={line} className="play-in" style={wait(0.5 + i * 0.9)}>
            {line}
          </p>
        ))}
      </div>
      <p
        className="play-in text-brand mt-2 flex items-center gap-1.5 text-[11px] font-semibold md:mt-3 md:text-sm"
        style={wait(2.2)}
      >
        <SparkleIcon className="size-3.5 flex-none md:size-4" />
        Draft, ready for your edits
      </p>
    </div>
  );
}

const STAGES = [
  ["Applied", "Resume and answers saved"],
  ["Interviewing", "On your calendar"],
  ["Offer", "You did it"],
] as const;

function Track({ job }: { job: Job }) {
  return (
    <div className={CARD}>
      <JobLine job={job} note="Tracker" />
      <ol className="mt-3 grid md:mt-5">
        {STAGES.map(([stage, detail], i) => (
          <li
            key={stage}
            className="relative flex items-center gap-2.5 pb-3 last:pb-0 md:gap-4 md:pb-5"
          >
            {i < STAGES.length - 1 && (
              <span className="bg-well absolute top-6 bottom-0 left-[0.6875rem] w-0.5 md:top-9 md:left-[1.0625rem]" />
            )}
            <span className="bg-well relative size-6 flex-none rounded-full md:size-9">
              <span
                className="play-in absolute inset-0 grid place-items-center rounded-full bg-(--color-updates) text-white"
                style={wait(0.5 + i * 0.9)}
              >
                <CheckIcon weight="bold" className="size-3 md:size-4" />
              </span>
            </span>
            <span>
              <span className="text-ink block text-xs font-semibold md:text-lg">{stage}</span>
              <span className="text-ink-meta block text-[11px] md:text-sm">{detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
