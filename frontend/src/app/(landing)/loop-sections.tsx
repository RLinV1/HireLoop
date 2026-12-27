import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { BoltGlyph, CheckGlyph, LockGlyph, ServerGlyph, SparkleGlyph } from "@/shared-ui/glyphs";

import { Arrive } from "./arrive";
import { CONTAINER, PANEL, PANEL_INSET, SectionHeading, TYPE } from "./layout-parts";
import { Scene } from "./scene";
import { at } from "./scene-at";

/**
 * The home page's Chrome extension and self-hosting sections. Each figure is
 * a small loop (scene.tsx) that starts when it comes on screen and holds when
 * it leaves; with reduced motion it is its finished frame.
 */

// --- The Chrome extension --------------------------------------------------

const EXTENSION_POINTS: [icon: ReactNode, text: string][] = [
  [<BoltGlyph key="b" className="size-[18px]" />, "One shortcut: Alt+Shift+F"],
  [
    <SparkleGlyph key="s" className="size-[18px]" />,
    "Written answers drafted by the AI model you choose",
  ],
  [<LockGlyph key="l" className="size-[18px]" />, "Never presses Sign In or solves a CAPTCHA"],
];

export function ExtensionSection() {
  return (
    <section aria-labelledby="extension-title" className="py-16 sm:py-24">
      <div className={cn(CONTAINER, "grid items-center gap-10 lg:grid-cols-[1fr_1.1fr]")}>
        <div>
          <SectionHeading
            id="extension-title"
            title="It fills the form. You check it."
            align="left"
          />
          <p className={cn(TYPE.lead, "text-ink-muted mt-5")}>
            Open an application on Greenhouse, Lever, Ashby or Workday. HireLoop fills in what it
            knows and drafts the written answers.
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
 * the panel asks for you.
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
            ? "sc sc-fill border-positive/50 bg-positive-tint"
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
      className="scene-lift border-border text-ink bg-panel overflow-hidden rounded-2xl border shadow-[0_1px_2px_rgb(14_19_32/.05),0_30px_60px_-30px_rgb(14_19_32/.35)]"
    >
      <div className="border-border-subtle bg-well flex items-center gap-1.5 border-b px-3 py-2.5">
        {["#ff5f57", "#febc2e", "#28c840"].map((c) => (
          <span key={c} className="size-2.5 rounded-full" style={{ background: c }} />
        ))}
        <span className="border-border text-ink-meta bg-panel ml-3 flex-1 truncate rounded-md border px-2.5 py-1 text-[11px]">
          job-boards.greenhouse.io/stripe/jobs
        </span>
        <kbd
          className="sc sc-press border-border text-ink-muted bg-panel rounded-md border px-1.5 py-0.5 font-mono text-[10px] font-semibold"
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
          <p className="text-ink-meta mt-4 text-[11px]">Check it, then submit.</p>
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
          "relative isolate overflow-hidden bg-[#0e1320] py-16 text-white sm:py-24 dark:ring-1 dark:ring-white/10",
        )}
      >
        <div className={cn(CONTAINER, "grid gap-10 lg:grid-cols-2 lg:items-center")}>
          <div className="min-w-0">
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
                    <span className="text-[#8a93ab]">{line.startsWith(" ") ? "  " : "$ "}</span>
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
