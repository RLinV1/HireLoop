"use client";

import { CheckIcon } from "@phosphor-icons/react/ssr";
import { useEffect, useRef, useState, type CSSProperties } from "react";

import { cn } from "@/lib/cn";
import { matchColor, matchTier } from "@/lib/match";

import { useLoopsHeld, useMediaQuery } from "./hooks";
import { AnswerIcon, FillIcon, MatchIcon, TailorIcon, TrackIcon } from "./loop-icons";

const STEP_MS = 4200;

const STEPS = [
  { name: "Find", Icon: MatchIcon, line: "Find jobs that fit you" },
  { name: "Tailor", Icon: TailorIcon, line: "Reword your resume for the job" },
  { name: "Fill", Icon: FillIcon, line: "Let the form fill itself in" },
  { name: "Answer", Icon: AnswerIcon, line: "Start from a draft, make it yours" },
  { name: "Track", Icon: TrackIcon, line: "Follow it all the way to an offer" },
] as const;

const JOBS = [
  {
    title: "Software Engineer Intern",
    company: "Stripe",
    score: 91,
    reasons: ["React and TypeScript", "Internship", "Near you"],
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
    score: 89,
    reasons: ["Python and SQL", "Internship", "Remote"],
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
    score: 84,
    reasons: ["React", "Accessibility", "Internship"],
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
      <div className="loop-stage">
        <div className="loop-track" aria-hidden="true" />
        <div aria-hidden="true">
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
            <li key={item.name}>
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
            <p key={job.title} className="play-in text-ink-meta text-xs sm:text-lg">
              {job.title}, <span className="whitespace-nowrap">{job.company}</span>
            </p>
            <p
              key={turn}
              className="play-in font-display text-ink mt-1 text-2xl leading-[1.1] font-medium tracking-[-0.03em] text-balance sm:mt-3 sm:text-[2.625rem]"
            >
              {STEPS[step].line}
            </p>
          </div>
          <div key={turn} className="loop-scene">
            {step === 0 && <Find job={job} />}
            {step === 1 && <Tailor job={job} />}
            {step === 2 && <Fill />}
            {step === 3 && <Answer job={job} />}
            {step === 4 && <Track />}
          </div>
        </div>
      </div>
    </figure>
  );
}

function Find({ job }: { job: Job }) {
  return (
    <div className="flex items-center gap-5 sm:gap-8">
      <div className="relative grid size-24 flex-none place-items-center sm:size-44">
        <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
          <circle cx="50" cy="50" r="43" fill="none" stroke="var(--color-well)" strokeWidth="9" />
          <circle
            cx="50"
            cy="50"
            r="43"
            fill="none"
            pathLength="100"
            stroke={matchColor(job.score)}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={`${job.score} 100`}
            className="loop-score"
          />
        </svg>
        <p className="font-display text-ink text-3xl font-medium tracking-[-0.04em] sm:text-6xl">
          {job.score}
          <span className="text-[0.5em]">%</span>
        </p>
      </div>
      <div className="grid gap-2 sm:gap-3">
        <p className="play-in text-ink font-semibold sm:text-xl">{matchTier(job.score)}</p>
        {job.reasons.map((reason, i) => (
          <p
            key={reason}
            className="play-in text-ink-muted flex items-center gap-2 text-xs sm:text-base"
            style={wait(0.6 + i * 0.25)}
          >
            <CheckIcon weight="bold" className="text-positive-ink size-4 flex-none" />
            {reason}
          </p>
        ))}
      </div>
    </div>
  );
}

function Tailor({ job }: { job: Job }) {
  return (
    <div className="grid w-full gap-4 sm:gap-6">
      {job.bullets.map(([before, after], i) => (
        <div key={before}>
          <p className="text-ink-meta text-sm sm:text-base">
            <span className="play-strike" style={wait(0.5 + i * 1.1)}>
              {before}
            </span>
          </p>
          <p
            className="play-wipe text-ink bg-brand-tint mt-1.5 rounded-lg px-3 py-2 text-sm leading-snug font-semibold sm:text-lg"
            style={wait(0.9 + i * 1.1)}
          >
            {after}
          </p>
        </div>
      ))}
    </div>
  );
}

const FIELDS = [
  ["Name", "Alex Morgan"],
  ["Email", "alex@example.com"],
  ["School", "Northview College"],
  ["Resume", "Alex_Morgan.pdf"],
] as const;

function Fill() {
  return (
    <div className="grid w-full gap-2 sm:gap-3">
      {FIELDS.map(([label, value], i) => (
        <div
          key={label}
          className="ring-border-strong flex h-10 items-center rounded-lg px-2.5 text-xs ring-1 sm:h-13 sm:px-4 sm:text-base"
        >
          <span className="text-ink-meta w-12 flex-none sm:w-20">{label}</span>
          <span className="play-wipe text-ink font-medium" style={wait(0.5 + i * 0.5)}>
            {value}
          </span>
          <CheckIcon
            weight="bold"
            className="play-in text-positive-ink ml-auto size-3.5 flex-none sm:size-4"
            style={wait(0.9 + i * 0.5)}
          />
        </div>
      ))}
    </div>
  );
}

function Answer({ job }: { job: Job }) {
  return (
    <div className="w-full">
      <p className="text-ink text-sm font-semibold sm:text-lg">Why {job.company}?</p>
      <div className="ring-border-strong text-ink mt-2 grid gap-2 rounded-lg p-3 text-sm leading-snug ring-1 sm:mt-3 sm:gap-3 sm:p-4 sm:text-lg">
        {job.answer.map((line, i) => (
          <p key={line} className="play-in" style={wait(0.5 + i * 0.9)}>
            {line}
          </p>
        ))}
      </div>
      <p className="play-in text-ink-meta mt-2 text-xs sm:mt-3 sm:text-base" style={wait(2.2)}>
        Edit it before you send it.
      </p>
    </div>
  );
}

const STAGES = ["Applied", "Interviewing", "Offer"] as const;

function Track() {
  return (
    <ol className="grid w-full">
      {STAGES.map((stage, i) => (
        <li
          key={stage}
          className="relative flex items-center gap-4 pb-6 last:pb-0 sm:gap-5 sm:pb-9"
        >
          {i < STAGES.length - 1 && (
            <span className="bg-well absolute top-8 bottom-0 left-[0.9375rem] w-0.5 sm:top-11 sm:left-[1.3125rem]" />
          )}
          <span className="bg-well relative grid size-8 flex-none place-items-center rounded-full sm:size-11">
            <span
              className="play-in absolute inset-0 grid place-items-center rounded-full bg-(--color-updates) text-white"
              style={wait(0.5 + i * 0.9)}
            >
              <CheckIcon weight="bold" className="size-4 sm:size-5" />
            </span>
          </span>
          <span
            className={cn(
              "font-display text-ink font-medium sm:text-2xl",
              i === STAGES.length - 1 && "font-semibold",
            )}
          >
            {stage}
          </span>
        </li>
      ))}
    </ol>
  );
}
