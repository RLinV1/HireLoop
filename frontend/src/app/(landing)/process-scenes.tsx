import { CheckIcon } from "@phosphor-icons/react/ssr";
import type { CSSProperties, ReactNode } from "react";

import { cn } from "@/lib/cn";
import { matchColor } from "@/lib/match";

import { FaviconLogo } from "./favicon-logo";

const wait = (seconds: number): CSSProperties => ({ animationDelay: `${seconds}s` });

function Window({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return (
    <div
      aria-hidden="true"
      className="text-ink bg-panel relative h-[400px] w-[540px] shrink-0 overflow-hidden rounded-2xl text-left text-[15px] leading-snug shadow-[0_0_0_1px_var(--mk-hairline),0_30px_60px_-24px_rgb(15_23_42/0.35)]"
    >
      <div className="flex h-12 items-center gap-1.5 border-b border-slate-900/10 bg-slate-50 px-4">
        {["#ff5f57", "#febc2e", "#28c840"].map((light) => (
          <span key={light} className="size-2.5 rounded-full" style={{ background: light }} />
        ))}
        <b className="ml-3 font-semibold">{title}</b>
        <span className="text-ink-meta ml-auto text-[13px]">{note}</span>
      </div>
      {children}
    </div>
  );
}

const LISTINGS = [
  ["Software Engineer Intern", "Stripe", "stripe.com", 91, "-70px", "150px", "-9deg"],
  ["Data Science Intern", "Databricks", "databricks.com", 89, "90px", "-40px", "7deg"],
  ["Frontend Engineer Intern", "Figma", "figma.com", 84, "-50px", "70px", "5deg"],
  ["Data Analyst Intern", "Duolingo", "duolingo.com", 72, "80px", "-170px", "-6deg"],
] as const;

export function JobsScene() {
  return (
    <Window title="Jobs" note="Best match first">
      <div className="grid gap-2.5 p-4">
        {LISTINGS.map(([title, company, domain, score, x, y, r], i) => (
          <div
            key={domain}
            className="play-gather bg-panel flex h-[74px] items-center gap-3.5 rounded-xl px-4 shadow-[0_0_0_1px_var(--mk-hairline),0_4px_12px_-6px_rgb(15_23_42/0.15)]"
            style={{ "--x": x, "--y": y, "--r": r } as CSSProperties}
          >
            <FaviconLogo domain={domain} className="size-10" />
            <span>
              <b className="block font-semibold">{title}</b>
              <span className="text-ink-meta text-[13px]">{company}</span>
            </span>
            <span
              className="play-in ml-auto flex items-center gap-2 text-lg font-semibold tabular-nums"
              style={wait(1.9 + i * 0.15)}
            >
              <span className="size-2.5 rounded-full" style={{ background: matchColor(score) }} />
              {score}%
            </span>
          </div>
        ))}
      </div>
    </Window>
  );
}

const REWORDED = [
  ["Made buttons for a project", "Built an accessible component library in React"],
  ["Wrote some tests", "Raised test coverage with Jest and Playwright"],
] as const;

export function ResumeScene() {
  return (
    <Window title="Resume for Figma" note="Your facts, reworded">
      <div className="grid h-[352px] grid-cols-[170px_1fr]">
        <div className="border-r border-slate-900/10 p-4">
          <FaviconLogo domain="figma.com" className="size-9" />
          <b className="mt-3 block font-semibold">Frontend Engineer Intern</b>
          <p className="text-ink-meta mt-5 text-[13px]">Looking for</p>
          {["React", "Accessibility", "Testing"].map((skill, i) => (
            <p key={skill} className="mt-2 flex items-center gap-2">
              <CheckIcon
                weight="bold"
                className="play-in text-positive-ink size-4"
                style={wait(1.6 + i * 0.5)}
              />
              {skill}
            </p>
          ))}
        </div>
        <div className="bg-slate-100 p-4">
          <div className="bg-panel h-full rounded-md p-5 shadow-sm">
            <b className="block text-center text-lg font-semibold">Alex Morgan</b>
            <span className="text-ink-meta block text-center text-[12px]">
              Northview University
            </span>
            <b className="mt-3 block border-b border-slate-900/15 pb-1 text-[13px] font-semibold">
              Projects
            </b>
            {REWORDED.map(([before, after], i) => (
              <div key={before} className="mt-3">
                <p className="text-ink-meta text-[13px]">
                  <span className="play-strike" style={wait(0.7 + i * 1.2)}>
                    {before}
                  </span>
                </p>
                <p
                  className="play-wipe bg-positive-tint mt-1 rounded px-1.5 py-1 text-[14px] font-medium"
                  style={wait(1.1 + i * 1.2)}
                >
                  {after}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Window>
  );
}

const FIELDS = [
  ["Full name", "Alex Morgan"],
  ["Email", "alex@example.com"],
  ["School", "Northview University"],
  ["Degree", "B.S. Computer Science"],
  ["Resume", "Alex_Morgan_Stripe.pdf"],
] as const;

export function FormScene() {
  return (
    <Window title="Apply to Stripe" note="Filled from your profile">
      <div className="grid gap-2.5 p-5">
        {FIELDS.map(([label, value], i) => (
          <div
            key={label}
            className="flex h-[52px] items-center rounded-lg px-4 ring-1 ring-slate-900/15"
          >
            <span className="text-ink-meta w-28 text-[13px]">{label}</span>
            <span className="play-wipe font-medium" style={wait(0.6 + i * 0.45)}>
              {value}
            </span>
            <span
              className="play-in bg-positive-ink ml-auto grid size-5 place-items-center rounded-full text-white"
              style={wait(1 + i * 0.45)}
            >
              <CheckIcon weight="bold" className="size-3" />
            </span>
          </div>
        ))}
      </div>
    </Window>
  );
}

const ANSWER = [
  "In my budgeting app, I spent the most time",
  "on the payment form, because one unclear",
  "field made people give up. Stripe works on",
  "that problem at a scale I want to learn from.",
];

export function AnswerScene() {
  return (
    <Window title="Apply to Stripe" note="One question left">
      <div className="p-6">
        <b className="font-semibold">Why do you want to work here?</b>
        <div className="relative mt-3 h-[196px] rounded-xl p-5 text-[17px] leading-relaxed ring-1 ring-slate-900/15">
          <span className="play-hide bg-brand absolute top-4 right-4 rounded-lg px-3 py-1.5 text-[13px] font-semibold text-white">
            Autofill with HireLoop AI
          </span>
          {ANSWER.map((line, i) => (
            <span key={line} className="play-wipe block" style={wait(2 + i * 0.5)}>
              {line}
            </span>
          ))}
        </div>
        <p className="play-in text-ink-meta mt-4" style={wait(4.1)}>
          Read it, edit it, make it yours.
        </p>
      </div>
    </Window>
  );
}

const COLUMNS = [
  [
    "Applied",
    [
      ["Stripe", "stripe.com"],
      ["Figma", "figma.com"],
      ["Duolingo", "duolingo.com"],
    ],
  ],
  [
    "Interviewing",
    [
      ["Databricks", "databricks.com"],
      ["Ramp", "ramp.com"],
    ],
  ],
  ["Offer", [["Datadog", "datadoghq.com"]]],
] as const;

export function TrackerScene() {
  return (
    <Window title="Tracker" note="6 applications">
      <div className="grid h-[352px] grid-cols-3 gap-3 p-4">
        {COLUMNS.map(([stage, cards], c) => (
          <div key={stage} className="rounded-xl bg-slate-100 p-2.5">
            <p className="px-1 pb-2.5 text-[13px] font-semibold">{stage}</p>
            <div className="grid gap-2">
              {cards.map(([company, domain], i) => {
                const newest = c === 0 && i === 0;
                return (
                  <div
                    key={company}
                    className={cn(
                      "bg-panel rounded-lg p-3 shadow-sm",
                      newest ? "play-gather ring-brand ring-2" : "play-in",
                    )}
                    style={
                      newest
                        ? ({ "--x": "120px", "--y": "-190px", "--r": "8deg" } as CSSProperties)
                        : wait(0.1 + (c + i) * 0.1)
                    }
                  >
                    <FaviconLogo domain={domain} className="size-7" />
                    <b className="mt-1.5 block text-[14px] font-semibold">{company}</b>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </Window>
  );
}
