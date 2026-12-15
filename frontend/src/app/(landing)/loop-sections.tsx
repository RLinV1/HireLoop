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
import { Scene } from "./scene";
import { at } from "./scene-at";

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
 *
 * Every figure here is a small loop (scene.tsx, 2026-12-13, the user's ask
 * to make each piece move as the reader scrolls to it): the clutter piles
 * up, the loop's steps light in turn, each stop's plate plays its own
 * screen, the extension fills its form, and the quick start types itself.
 * A loop starts when its figure comes on screen and holds when it leaves;
 * with reduced motion each one is its finished frame.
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
            <Scene
              loop={9}
              className="bg-well border-border-strong relative h-72 overflow-hidden rounded-[20px] border border-dashed sm:h-80"
            >
              {MESS.map(([text, left, top, turn], i) => (
                <span
                  key={text}
                  className="sc sc-pile border-border text-ink-muted absolute rounded-[10px] border bg-white px-3 py-2 text-[12.5px] whitespace-nowrap shadow-[0_6px_14px_-10px_rgb(14_19_32/.4)]"
                  style={{ left, top, transform: `rotate(${turn}deg)`, ...at(i * 0.45) }}
                >
                  {text}
                </span>
              ))}
            </Scene>
            <figcaption className="mt-4 flex flex-wrap justify-between gap-x-4 gap-y-1 text-sm">
              <b className="text-ink font-semibold">The usual way</b>
              <span className="text-ink-meta">Ten tabs, one spreadsheet, the same form again</span>
            </figcaption>
          </figure>
          <figure>
            <Scene
              loop={8}
              className="border-border relative flex h-72 flex-col items-center justify-center gap-6 overflow-hidden rounded-[20px] border bg-white sm:h-80"
            >
              <div className="flex flex-wrap items-center justify-center gap-2 px-4">
                {STEPS.map((step, i) => (
                  <span key={step} className="flex items-center gap-2">
                    <span
                      className="sc sc-light text-ink rounded-full px-3.5 py-2 text-sm font-semibold"
                      style={{ background: STEP_BLEND[i], ...at(0.3 + i * 0.7) }}
                    >
                      {step}
                    </span>
                    {i < STEPS.length - 1 && (
                      <span className="sc sc-light flex" style={at(0.65 + i * 0.7)}>
                        <ArrowGlyph className="text-ink-meta size-4" />
                      </span>
                    )}
                  </span>
                ))}
              </div>
              <svg viewBox="0 0 320 40" className="h-10 w-[min(20rem,80%)]" fill="none">
                <path
                  d="M300 4 V18 A16 16 0 0 1 284 34 H36 A16 16 0 0 1 20 18 V5"
                  className="sc sc-march stroke-brand"
                  strokeWidth="1.75"
                  strokeDasharray="4 5"
                  strokeLinecap="round"
                />
                <path
                  d="M14 11 L20 4 L26 11"
                  className="stroke-brand"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              <span
                className="sc sc-pop text-brand-ink font-mono text-[11px] font-semibold tracking-[0.14em] uppercase"
                style={at(3)}
              >
                Next job, same profile
              </span>
            </Scene>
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

/** Each stop's plate: a small piece of its screen, playing its own loop
 *  (a `Scene` in FourStops): the resume is read into the bank, the match
 *  is scored, the form is filled up to the question only you can answer,
 *  and a tracker row moves on a stage. */
const PLATES: Record<(typeof STOPS)[number], ReactNode> = {
  resumes: (
    <PlateCard>
      <span className="sc sc-scan from-brand/0 via-brand/15 to-brand/0 pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b opacity-0" />
      <div className="mb-2 flex items-center justify-between gap-2">
        <b className="text-[13px] font-semibold">Experience bank</b>
        <span
          className="sc sc-pop bg-positive-tint text-positive-ink rounded-full px-2 py-0.5 text-[10.5px] font-semibold"
          style={at(2.4)}
        >
          Read from resume.pdf
        </span>
      </div>
      {[
        ["B.S. Computer Science", "Education"],
        ["Teaching Assistant", "Experience"],
        ["IT Support Intern", "Experience"],
        ["Budget Tracker", "Project"],
      ].map(([what, kind], i) => (
        <div
          key={what}
          className="sc sc-in border-border-subtle flex justify-between gap-2 border-t py-1.5 text-xs"
          style={at(0.3 + i * 0.5)}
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
        <span
          className="sc sc-pop bg-positive-tint text-positive-ink rounded-full px-2 py-0.5 text-[11px] font-bold"
          style={at(1.9)}
        >
          91%
        </span>
      </div>
      {[
        ["Meaning", 0.92],
        ["Skills", 0.86],
        ["Title", 0.95],
        ["Experience", 0.7],
      ].map(([label, share], i) => (
        <div key={label} className="mt-2 flex items-center gap-2 text-[11px]">
          <span className="text-ink-meta w-16">{label}</span>
          <span className="bg-well h-1.5 flex-1 overflow-hidden rounded-full">
            <span
              className="sc sc-grow bg-brand block h-full rounded-full"
              style={{ width: `${Number(share) * 100}%`, ...at(0.3 + i * 0.35) }}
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
      ].map(([label, value], i) => (
        <div
          key={label}
          className="sc sc-fill my-1.5 flex h-7 items-center gap-2 rounded-lg border border-[#9be8cb] bg-[#effcf6] px-2 text-xs"
          style={at(0.4 + i * 0.6)}
        >
          <span className="text-ink-meta w-16 flex-none text-[11px]">{label}</span>
          <span className="sc sc-type truncate" style={at(0.4 + i * 0.6)}>
            {value}
          </span>
          <span
            className="sc sc-pop bg-positive ml-auto grid size-4 flex-none place-items-center rounded-full text-white [--glyph-accent:white]"
            style={at(0.8 + i * 0.6)}
          >
            <CheckGlyph className="size-[11px]" />
          </span>
        </div>
      ))}
      <div
        className="sc sc-glow border-gold my-1.5 flex h-7 items-center gap-2 rounded-lg border border-dashed px-2 text-xs"
        style={at(2.4)}
      >
        <span className="text-ink-meta w-16 flex-none text-[11px]">Why us?</span>
        <span className="text-gold-ink">Waiting for your answer</span>
        <span className="sc sc-blink bg-gold-ink -ml-1 h-3.5 w-px" />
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
      ].map(([company, stage, tone], i) => (
        <div
          key={company}
          className="sc sc-in border-border-subtle flex items-center justify-between border-t py-1.5 text-xs"
          style={at(0.3 + i * 0.35)}
        >
          <b className="font-semibold">{company}</b>
          <span className={cn("rounded-full px-2 py-0.5 text-[10.5px] font-semibold", tone)}>
            {stage}
          </span>
        </div>
      ))}
      {/* The row that moves: Lyft, saved, then applied to. */}
      <div
        className="sc sc-flash border-border-subtle -mx-1.5 flex items-center justify-between rounded-md border-t px-1.5 py-1.5 text-xs"
        style={at(0)}
      >
        <b className="font-semibold">Lyft</b>
        <span className="grid justify-items-end">
          <span
            className="sc sc-swap-out bg-well text-ink-muted rounded-full px-2 py-0.5 text-[10.5px] font-semibold opacity-0 [grid-area:1/1]"
            style={at(0)}
          >
            Saved
          </span>
          <span
            className="sc sc-swap-in rounded-full bg-[#e3f8ef] px-2 py-0.5 text-[10.5px] font-semibold text-[#0b6e4f] [grid-area:1/1]"
            style={at(0)}
          >
            Applied
          </span>
        </span>
      </div>
    </PlateCard>
  ),
};

function PlateCard({ children }: { children: ReactNode }) {
  return (
    <div className="text-ink relative w-full max-w-[19rem] overflow-hidden rounded-2xl bg-white p-4 shadow-[0_1px_2px_rgb(14_19_32/.05),0_24px_48px_-24px_rgb(14_19_32/.35)]">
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
                <Arrive className="scene-lift border-border h-full rounded-3xl border bg-white p-3 hover:shadow-[0_24px_48px_-30px_rgb(14_19_32/.35)] sm:p-4">
                  <div
                    className="rise relative flex h-64 items-center justify-center overflow-hidden rounded-[20px] p-6 sm:h-72"
                    style={{ background: studioGround({ glow: page.glow }) }}
                  >
                    <Scene loop={7} className="flex w-full justify-center">
                      {PLATES[slug]}
                    </Scene>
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

/**
 * A browser window: an application on the left, HireLoop's side panel on the
 * right. Its loop (a `Scene`): the shortcut is pressed, the fields fill one
 * by one as the panel counts them, the written answer's draft comes in, and
 * the panel asks for you. Submit stays yours.
 */
function BrowserMock() {
  // When each field fills, in the scene's seconds.
  const fill = (i: number) => 0.6 + i * 0.7;
  const field = (label: string, value: string, i: number, done = true) => (
    <div key={label} className="mt-2.5">
      <p className="text-ink-muted mb-1 text-[11px]">{label}</p>
      <div
        className={cn(
          "flex h-8 items-center gap-2 rounded-md border px-2.5 text-xs",
          done
            ? "sc sc-fill border-[#9be8cb] bg-[#effcf6]"
            : "border-gold bg-gold-tint border-dashed",
        )}
        style={at(fill(i))}
      >
        <span className={cn("truncate", done ? "sc sc-type" : "sc sc-pop")} style={at(fill(i))}>
          {value}
        </span>
        {done && (
          <span
            className="sc sc-pop bg-positive ml-auto grid size-4 flex-none place-items-center rounded-full text-white [--glyph-accent:white]"
            style={at(fill(i) + 0.45)}
          >
            <CheckGlyph className="size-[11px]" />
          </span>
        )}
      </div>
    </div>
  );
  return (
    <Scene
      loop={9}
      className="scene-lift border-border text-ink overflow-hidden rounded-2xl border bg-white shadow-[0_1px_2px_rgb(14_19_32/.05),0_30px_60px_-30px_rgb(14_19_32/.35)]"
    >
      <div className="border-border-subtle bg-well flex items-center gap-1.5 border-b px-3 py-2.5">
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <span key={c} className="size-2.5 rounded-full" style={{ background: c }} />
        ))}
        <span className="border-border text-ink-meta ml-3 flex-1 truncate rounded-md border bg-white px-2.5 py-1 text-[11px]">
          job-boards.greenhouse.io/stripe/jobs
        </span>
        <kbd
          className="sc sc-press border-border text-ink-muted rounded-md border bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold"
          style={at(0.1)}
        >
          Alt+Shift+F
        </kbd>
      </div>
      <div className="grid grid-cols-[1fr_11rem] sm:grid-cols-[1fr_13rem]">
        <div className="p-4 sm:p-5">
          <b className="text-sm font-semibold">Software Engineer Intern</b>
          <p className="text-ink-meta text-xs">Stripe · San Francisco</p>
          {field("First name", "Alex", 0)}
          {field("Last name", "Morgan", 1)}
          {field("Email", "alex@example.com", 2)}
          {field("Why Stripe?", "Draft ready for you to review", 3, false)}
        </div>
        <div className="border-border-subtle bg-rail border-l p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold">
            <span className="bg-brand grid size-5 place-items-center rounded-md">
              <span className="border-mint size-2.5 rounded-full border-2" />
            </span>
            HireLoop
            <span
              className="sc sc-pop bg-positive-tint text-positive-ink ml-auto rounded-full px-1.5 py-0.5 text-[10px]"
              style={at(fill(3))}
            >
              Filled
            </span>
          </div>
          <p className="font-display mt-4 text-3xl leading-none font-medium">
            {/* 11 to 14 as the fields fill (sc-count); 14 when still. */}
            <span className="inline-block h-[1em] overflow-hidden align-bottom">
              <span className="sc sc-count flex [translate:0_-3em] flex-col">
                {[11, 12, 13, 14].map((n) => (
                  <span key={n} className="block h-[1em]">
                    {n}
                  </span>
                ))}
              </span>
            </span>
            <span className="text-ink-meta text-base">/15</span>
          </p>
          <p className="text-ink-meta mt-1 text-[11px]">fields filled</p>
          <p className="text-ink-meta mt-4 font-mono text-[10px] tracking-widest">NEEDS YOU</p>
          <div
            className="sc sc-glow bg-gold-tint mt-1.5 rounded-md px-2 py-1.5 text-[11px]"
            style={at(fill(3) + 0.3)}
          >
            Why Stripe? <b className="font-semibold">Review draft</b>
          </div>
          <p className="text-ink-meta mt-4 text-[11px]">Only you can press Submit.</p>
        </div>
      </div>
    </Scene>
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
            {/* The quick start types itself, a line at a time, then opens
                the app (a `Scene`); the page's text is the README's, read
                whole by assistive technology. */}
            <pre className="mt-7 overflow-x-auto rounded-2xl border border-[#262c3d] bg-[#161b29] px-5 py-4 font-mono text-[13px] leading-[1.8] text-[#cdd3e0]">
              <span className="sr-only">{QUICK_START.join("\n")}</span>
              <Scene loop={10}>
                {QUICK_START.map((line, i) => (
                  <span key={line} className="block">
                    <span className="text-[#6f7891]">{line.startsWith(" ") ? "  " : "$ "}</span>
                    <span className="sc sc-type inline-block align-top" style={at(0.3 + i * 0.8)}>
                      {line.trim()}
                    </span>
                  </span>
                ))}
                <span
                  className="sc sc-pop block origin-left"
                  style={at(0.3 + QUICK_START.length * 0.8)}
                >
                  <span className="text-mint">✓</span> open http://localhost:3000
                  <span className="sc sc-blink bg-mint ml-1 inline-block h-[1.1em] w-[0.55em] align-[-0.2em]" />
                </span>
              </Scene>
            </pre>
          </div>
          <ul className="grid gap-4">
            {FACTS.map(([icon, title, body], i) => (
              <li
                key={title}
                className="scene-lift rounded-[18px] border border-[#262c3d] bg-[#141a29] p-5 hover:border-[#34405a]"
              >
                {/* Each fact's mark glows in turn (a `Scene` of its own). */}
                <Scene loop={6} className="inline-block">
                  <span
                    className="sc sc-glow text-mint grid size-9 place-items-center rounded-xl bg-[#1d2436] [--glow:rgb(122_240_200/.25)] [--glyph-accent:var(--color-mint)]"
                    style={at(0.4 + i * 0.9)}
                  >
                    {icon}
                  </span>
                </Scene>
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
