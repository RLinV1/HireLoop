import Link from "next/link";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import {
  ArrowGlyph,
  BoltGlyph,
  CheckGlyph,
  LockGlyph,
  ServerGlyph,
  SparkleGlyph,
} from "@/shared-ui/glyphs";

import { Arrive } from "./arrive";
import { FEATURES, type FeatureSlug } from "./features/catalog";
import { featureContent } from "./features/content";
import { FeatureIcon } from "./features/feature-icon";
import { CONTAINER, PANEL, PANEL_INSET, SectionHeading, studioGround, TYPE } from "./layout-parts";

/**
 * The home page's sections after the hero in the Orbit revamp (2026-12-13,
 * the user's pick of the mockups): the problem, the four stops on the loop,
 * the Chrome extension, and self-hosting. Every section is on the drafting
 * grid's white ground with HireLoop's blends on its plates, as before; the
 * self-host section is the page's one dark panel. The sections they
 * replaced (problems.tsx, why-exists.tsx, product-sections.tsx) are
 * unmounted and their files kept. No label above a heading (the user had
 * those removed in KAN-923); a plate's "FIG." mark is a drafting note, not
 * a heading's label.
 */

/** A small mark in the drafting grid's mono caps: a figure's number on a plate. */
function FigMark({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "text-ink/45 absolute right-3.5 bottom-3 font-mono text-[10px] font-semibold tracking-[0.12em]",
        className,
      )}
    >
      {children}
    </span>
  );
}

// --- The problem: the usual way against the loop ---------------------------

/** The usual way's clutter: what a student keeps open while applying. */
const MESS: [text: string, left: string, top: string, turn: number][] = [
  ["Stripe · Careers", "6%", "9%", -3],
  ["LinkedIn", "52%", "7%", 4],
  ["Copy, paste, repeat", "18%", "30%", 2],
  ["resume_FINAL_v7.pdf", "56%", "37%", -5],
  ["applications.xlsx", "8%", "59%", 3],
  ["“Why do you want to work here?”", "40%", "62%", -2],
  ["No reply · 6 weeks", "62%", "80%", 5],
  ["Careers page, again", "12%", "83%", -4],
];

const STEPS = ["Resume", "Match", "Fill", "Track"] as const;
const STEP_BLEND = [
  "linear-gradient(160deg,#c9dcff,#9fb8ff 60%,#b7a8ff)",
  "linear-gradient(160deg,#c7f1de,#93dcc0 60%,#a9e3f0)",
  "linear-gradient(160deg,#ffeec7,#ffd68f 60%,#ffc4a8)",
  "linear-gradient(160deg,#ffd3ea,#f4a8d3 60%,#c8b2ff)",
];

export function ProblemSection() {
  return (
    <section aria-labelledby="problem-title" className="py-16 sm:py-24">
      <div className={CONTAINER}>
        <SectionHeading
          id="problem-title"
          title="Applying shouldn’t feel like a second job"
          align="left"
        />
        <div className="mt-10 grid gap-5 md:grid-cols-2">
          <figure>
            <div
              aria-hidden="true"
              className="bg-well border-border-strong relative h-72 overflow-hidden rounded-[20px] border border-dashed sm:h-80"
            >
              {MESS.map(([text, left, top, turn]) => (
                <span
                  key={text}
                  className="border-border text-ink-muted absolute rounded-[10px] border bg-white px-3 py-2 text-[12.5px] whitespace-nowrap shadow-[0_6px_14px_-10px_rgb(14_19_32/.4)]"
                  style={{ left, top, transform: `rotate(${turn}deg)` }}
                >
                  {text}
                </span>
              ))}
            </div>
            <figcaption className="mt-4 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
              <b className="text-ink font-semibold">The usual way</b>
              <span className="text-ink-meta">Ten tabs, one spreadsheet, the same form again</span>
            </figcaption>
          </figure>
          <figure>
            <div
              aria-hidden="true"
              className="border-border relative flex h-72 flex-col items-center justify-center gap-6 overflow-hidden rounded-[20px] border bg-white sm:h-80"
            >
              <div className="flex flex-wrap items-center justify-center gap-2 px-4">
                {STEPS.map((step, i) => (
                  <span key={step} className="flex items-center gap-2">
                    <span
                      className="text-ink rounded-full px-3.5 py-2 text-sm font-semibold"
                      style={{ background: STEP_BLEND[i] }}
                    >
                      {step}
                    </span>
                    {i < STEPS.length - 1 && <ArrowGlyph className="text-ink-meta size-4" />}
                  </span>
                ))}
              </div>
              <svg viewBox="0 0 320 40" className="h-10 w-[min(20rem,80%)]" fill="none">
                <path
                  d="M300 4 C300 34, 20 34, 20 6"
                  className="stroke-brand"
                  strokeWidth="1.75"
                  strokeDasharray="4 5"
                  strokeLinecap="round"
                />
                <path
                  d="M14 12 L20 4 L26 12"
                  className="stroke-brand"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
              <span className="text-brand-ink font-mono text-[11px] font-semibold tracking-[0.14em] uppercase">
                Next job, same profile
              </span>
            </div>
            <figcaption className="mt-4 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
              <b className="text-ink font-semibold">With HireLoop</b>
              <span className="text-ink-meta">Tell it once. Every step after uses it.</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>
  );
}

// --- Four stops on the loop ------------------------------------------------

const STOPS = [
  "resumes",
  "matching",
  "auto-apply",
  "tracker",
] as const satisfies readonly FeatureSlug[];

/** Each stop's plate: a small piece of its screen, still. */
const PLATES: Record<(typeof STOPS)[number], ReactNode> = {
  resumes: (
    <PlateCard>
      <div className="mb-2 flex items-center justify-between gap-2">
        <b className="text-[13px] font-semibold">Experience bank</b>
        <span className="bg-positive-tint text-positive-ink rounded-full px-2 py-0.5 text-[10.5px] font-semibold">
          Read from resume.pdf
        </span>
      </div>
      {[
        ["B.S. Computer Science", "Education"],
        ["Teaching Assistant", "Experience"],
        ["IT Support Intern", "Experience"],
        ["Budget Tracker", "Project"],
      ].map(([what, kind]) => (
        <div
          key={what}
          className="border-border-subtle flex justify-between gap-2 border-t py-1.5 text-xs"
        >
          <span className="truncate font-medium">{what}</span>
          <span className="text-ink-meta">{kind}</span>
        </div>
      ))}
    </PlateCard>
  ),
  matching: (
    <PlateCard>
      <div className="flex items-start justify-between gap-2">
        <div>
          <b className="block text-[13px] font-semibold">Software Engineer Intern</b>
          <span className="text-ink-meta text-xs">Stripe</span>
        </div>
        <span className="bg-positive-tint text-positive-ink rounded-full px-2 py-0.5 text-[11px] font-bold">
          91%
        </span>
      </div>
      {[
        ["Meaning", 0.92],
        ["Skills", 0.86],
        ["Title", 0.95],
        ["Experience", 0.7],
      ].map(([label, share]) => (
        <div key={label} className="mt-2 flex items-center gap-2 text-[11px]">
          <span className="text-ink-meta w-16">{label}</span>
          <span className="bg-well h-1.5 flex-1 overflow-hidden rounded-full">
            <span
              className="bg-brand block h-full rounded-full"
              style={{ width: `${Number(share) * 100}%` }}
            />
          </span>
        </div>
      ))}
    </PlateCard>
  ),
  "auto-apply": (
    <PlateCard>
      <b className="mb-2 block text-[13px] font-semibold">Stripe · Software Engineer Intern</b>
      {[
        ["First name", "Alex"],
        ["Email", "alex@example.com"],
        ["School", "Northview University"],
      ].map(([label, value]) => (
        <div
          key={label}
          className="my-1.5 flex h-7 items-center gap-2 rounded-lg border border-[#9be8cb] bg-[#effcf6] px-2 text-xs"
        >
          <span className="text-ink-meta w-16 flex-none text-[11px]">{label}</span>
          <span className="truncate">{value}</span>
          <span className="bg-positive ml-auto grid size-4 flex-none place-items-center rounded-full text-white [--glyph-accent:white]">
            <CheckGlyph className="size-[11px]" />
          </span>
        </div>
      ))}
      <div className="border-gold my-1.5 flex h-7 items-center gap-2 rounded-lg border border-dashed px-2 text-xs">
        <span className="text-ink-meta w-16 flex-none text-[11px]">Why us?</span>
        <span className="text-gold-ink">Waiting for your answer</span>
      </div>
    </PlateCard>
  ),
  tracker: (
    <PlateCard>
      <div className="text-ink-meta mb-1 flex justify-between font-mono text-[10px] tracking-widest">
        <span>COMPANY</span>
        <span>STAGE</span>
      </div>
      {[
        ["Stripe", "Applied", "bg-[#e3f8ef] text-[#0b6e4f]"],
        ["Notion", "Interviewing", "bg-[#fff4dc] text-[#9a5f00]"],
        ["Airtable", "Offer", "bg-brand-tint text-brand-ink"],
        ["Lyft", "Saved", "bg-well text-ink-muted"],
      ].map(([company, stage, tone]) => (
        <div
          key={company}
          className="border-border-subtle flex items-center justify-between border-t py-1.5 text-xs"
        >
          <b className="font-semibold">{company}</b>
          <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-semibold", tone)}>
            {stage}
          </span>
        </div>
      ))}
    </PlateCard>
  ),
};

function PlateCard({ children }: { children: ReactNode }) {
  return (
    <div className="text-ink w-full max-w-[19rem] rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgb(14_19_32/.05),0_24px_48px_-24px_rgb(14_19_32/.35)]">
      {children}
    </div>
  );
}

export function FourStops() {
  return (
    <section aria-labelledby="stops-title" className="py-16 sm:py-24">
      <div className={CONTAINER}>
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <SectionHeading id="stops-title" title="Four stops on the loop" align="left" />
          <p className={cn(TYPE.lead, "text-ink-meta max-w-sm md:text-right")}>
            Each one uses what the last one learned about you, so nothing gets typed twice.
          </p>
        </div>
        <ol className="mt-10 grid gap-5 md:grid-cols-2">
          {STOPS.map((slug, i) => {
            const page = FEATURES[slug];
            const content = featureContent[slug];
            const points = content.sections[0]?.points?.slice(0, 2) ?? [];
            return (
              <li key={slug}>
                <Arrive className="border-border h-full rounded-3xl border bg-white p-3 sm:p-4">
                  <div
                    className="rise relative flex h-64 items-center justify-center overflow-hidden rounded-[20px] p-6 sm:h-72"
                    style={{ background: studioGround({ glow: page.glow }) }}
                  >
                    {PLATES[slug]}
                    <FigMark>FIG. 0{i + 2}</FigMark>
                  </div>
                  <div className="px-2 pt-5 pb-3 sm:px-3">
                    <p className="text-ink inline-flex items-center gap-2.5 text-sm font-medium">
                      <FeatureIcon feature={page} size="sm" />
                      <span className="text-ink-meta font-mono text-xs">0{i + 1}</span>
                      {page.name}
                    </p>
                    <h3 className={cn(TYPE.card, "text-ink mt-4")}>
                      <Link href={page.href} className="hover:text-brand-ink transition-colors">
                        {content.hero.title}
                      </Link>
                    </h3>
                    <p className="text-ink-muted mt-2.5 text-[15.5px] leading-relaxed">
                      {content.hero.subtitle}
                    </p>
                    <ul className="mt-4">
                      {points.map((point) => (
                        <li
                          key={point}
                          className="border-border-subtle text-ink flex items-center gap-2.5 border-t py-2.5 text-[14.5px]"
                        >
                          <CheckGlyph className="text-positive size-[18px] flex-none [--glyph-accent:var(--color-positive)]" />
                          {point}
                        </li>
                      ))}
                    </ul>
                  </div>
                </Arrive>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}

// --- The Chrome extension --------------------------------------------------

const EXTENSION_POINTS: [icon: ReactNode, text: string][] = [
  [<BoltGlyph key="b" className="size-[18px]" />, "One shortcut: Alt+Shift+F"],
  [
    <SparkleGlyph key="s" className="size-[18px]" />,
    "Written answers drafted by the AI model you choose",
  ],
  [<LockGlyph key="l" className="size-[18px]" />, "Never presses Submit or Create Account"],
];

export function ExtensionSection() {
  return (
    <section aria-labelledby="extension-title" className="py-16 sm:py-24">
      <div className={cn(CONTAINER, "grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]")}>
        <div>
          <SectionHeading
            id="extension-title"
            title="It fills the form. You press Submit."
            align="left"
          />
          <p className={cn(TYPE.lead, "text-ink-muted mt-5")}>
            Open an application on Greenhouse, Lever, Ashby or Workday. HireLoop fills every field
            it knows from Chrome’s side panel, drafts the written answers, and leaves the last click
            to you.
          </p>
          <ul className="mt-6">
            {EXTENSION_POINTS.map(([icon, text]) => (
              <li
                key={text}
                className="border-border-subtle text-ink flex items-center gap-2.5 border-t py-2.5 text-[14.5px]"
              >
                <span className="text-brand flex-none">{icon}</span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <BrowserMock />
      </div>
    </section>
  );
}

/** A browser window: an application on the left, HireLoop's side panel on the right. */
function BrowserMock() {
  const field = (label: string, value: string, done = true) => (
    <div key={label} className="mt-2.5">
      <p className="text-ink-muted mb-1 text-[11px]">{label}</p>
      <div
        className={cn(
          "flex h-8 items-center gap-2 rounded-md border px-2.5 text-xs",
          done ? "border-[#9be8cb] bg-[#effcf6]" : "border-gold bg-gold-tint border-dashed",
        )}
      >
        <span className="truncate">{value}</span>
        {done && (
          <span className="bg-positive ml-auto grid size-4 flex-none place-items-center rounded-full text-white [--glyph-accent:white]">
            <CheckGlyph className="size-[11px]" />
          </span>
        )}
      </div>
    </div>
  );
  return (
    <div
      aria-hidden="true"
      className="border-border text-ink overflow-hidden rounded-2xl border bg-white shadow-[0_1px_2px_rgb(14_19_32/.05),0_30px_60px_-30px_rgb(14_19_32/.35)]"
    >
      <div className="border-border-subtle bg-well flex items-center gap-1.5 border-b px-3 py-2.5">
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <span key={c} className="size-2.5 rounded-full" style={{ background: c }} />
        ))}
        <span className="border-border text-ink-meta ml-3 flex-1 truncate rounded-md border bg-white px-2.5 py-1 text-[11px]">
          job-boards.greenhouse.io/stripe/jobs
        </span>
      </div>
      <div className="grid grid-cols-[1fr_11rem] sm:grid-cols-[1fr_13rem]">
        <div className="p-4 sm:p-5">
          <b className="text-sm font-semibold">Software Engineer Intern</b>
          <p className="text-ink-meta text-xs">Stripe · San Francisco</p>
          {field("First name", "Alex")}
          {field("Last name", "Morgan")}
          {field("Email", "alex@example.com")}
          {field("Why Stripe?", "Draft ready for you to review", false)}
        </div>
        <div className="border-border-subtle bg-rail border-l p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="bg-brand grid size-5 place-items-center rounded-md">
              <span className="border-mint size-2.5 rounded-full border-2" />
            </span>
            HireLoop
            <span className="bg-positive-tint text-positive-ink ml-auto rounded-full px-1.5 py-0.5 text-[10px]">
              Filled
            </span>
          </div>
          <p className="font-display mt-4 text-3xl leading-none font-medium">
            14<span className="text-ink-meta text-base">/15</span>
          </p>
          <p className="text-ink-meta mt-1 text-[11px]">fields filled</p>
          <p className="text-ink-meta mt-4 font-mono text-[10px] tracking-widest">NEEDS YOU</p>
          <div className="bg-gold-tint mt-1.5 rounded-md px-2 py-1.5 text-[11px]">
            Why Stripe? <b className="font-semibold">Review draft</b>
          </div>
          <p className="text-ink-meta mt-4 text-[11px]">Only you can press Submit.</p>
        </div>
      </div>
    </div>
  );
}

// --- Yours to run ----------------------------------------------------------

const FACTS: [icon: ReactNode, title: string, body: string][] = [
  [
    <ServerGlyph key="s" className="size-5" />,
    "Self-hosted",
    "One Docker Compose stack runs the web app, the API, the job feed and the database.",
  ],
  [
    <LockGlyph key="l" className="size-5" />,
    "Private by default",
    "No analytics and no tracking. Your data goes to no hosted service unless you set one up, such as an AI model key.",
  ],
  [
    <CheckGlyph key="c" className="size-5" />,
    "Free and MIT licensed",
    "Read the code, change it, keep it.",
  ],
];

/** The README's quick start, word for word; a line that starts with a space
 *  carries on the one above it. */
const QUICK_START = [
  "git clone https://github.com/RLinV1/HireLoop.git",
  "cd HireLoop",
  "./selfhost/supabase/generate-keys.sh",
  "docker compose -f selfhost/docker-compose.yml \\",
  "  up -d --build --wait",
];

export function SelfHostSection() {
  return (
    <section aria-labelledby="selfhost-title" className={cn(PANEL_INSET, "py-2")}>
      <Arrive
        className={cn(
          PANEL,
          "bg-inverse text-on-inverse relative isolate overflow-hidden py-16 sm:py-24",
        )}
      >
        <div className={cn(CONTAINER, "grid gap-10 lg:grid-cols-2 lg:items-center")}>
          <div>
            <h2 id="selfhost-title" className={cn(TYPE.chapter, "text-white")}>
              Runs on your machine. Answers to no one else.
            </h2>
            <p className={cn(TYPE.lead, "mt-5 text-[#aab1c3]")}>
              HireLoop is free and open source. Start it with Docker on your laptop or your own
              server. Your resumes, answers and passwords stay there.
            </p>
            <pre className="mt-7 overflow-x-auto rounded-2xl border border-[#262c3d] bg-[#161b29] px-5 py-4 font-mono text-[13px] leading-[1.8] text-[#cdd3e0]">
              {QUICK_START.map((line) => (
                <span key={line} className="block">
                  <span className="text-[#6f7891]">{line.startsWith(" ") ? "  " : "$ "}</span>
                  {line.trim()}
                </span>
              ))}
              <span className="block">
                <span className="text-mint">✓</span> open http://localhost:3000
              </span>
            </pre>
          </div>
          <ul className="grid gap-4">
            {FACTS.map(([icon, title, body]) => (
              <li key={title} className="rounded-[18px] border border-[#262c3d] bg-[#141a29] p-5">
                <span className="text-mint grid size-9 place-items-center rounded-xl bg-[#1d2436] [--glyph-accent:var(--color-mint)]">
                  {icon}
                </span>
                <h3 className="mt-3.5 text-[17px] font-semibold text-white">{title}</h3>
                <p className="mt-1.5 text-sm text-[#9aa2b5]">{body}</p>
              </li>
            ))}
          </ul>
        </div>
      </Arrive>
    </section>
  );
}
