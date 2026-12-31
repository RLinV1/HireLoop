import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { CheckGlyph, LockGlyph, ServerGlyph } from "@/shared-ui/glyphs";

import { Arrive } from "./arrive";
import { CONTAINER, PANEL, PANEL_INSET, TYPE } from "./layout-parts";
import { Scene } from "./scene";
import { at } from "./scene-at";
import { SignUpSwap } from "./sign-up-swap";
import { Stage3D } from "./stage-3d";
import { WaitlistButton } from "./waitlist-button";

/**
 * The home page's self-hosting section. Each figure is
 * a small loop (scene.tsx) that starts when it comes on screen and holds when
 * it leaves; with reduced motion it is its finished frame.
 */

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
          "relative isolate overflow-hidden bg-[#0e1320] py-10 text-white sm:py-14 dark:ring-1 dark:ring-white/10",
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
            <SignUpSwap
              open={null}
              inviteOnly={
                <div className="mt-7 flex flex-wrap items-center gap-x-6 gap-y-4">
                  <p className="min-w-0 flex-1 basis-64 text-[#aab1c3]">
                    <strong className="block font-semibold text-white">
                      Don&apos;t want to set it up?
                    </strong>
                    Try HireLoop here on the website. It&apos;s in limited beta, so spots open a few
                    at a time.
                  </p>
                  <WaitlistButton />
                </div>
              }
            />
          </div>
          <div className="grid gap-4">
            <Stage3D name="server" className="h-28 sm:h-32">
              <ServerGlyph className="text-mint absolute inset-0 m-auto size-14 [--glyph-accent:var(--color-mint)]" />
            </Stage3D>
            <ul className="grid gap-3">
              {FACTS.map(([icon, title, body], i) => (
                <li
                  key={title}
                  className="scene-lift flex gap-4 rounded-[18px] border border-[#262c3d] bg-[#141a29] p-4 hover:border-[#34405a]"
                >
                  {/* Each fact's mark glows in turn (a `Scene` of its own). */}
                  <Scene loop={6} className="flex-none">
                    <span
                      className="sc sc-glow text-mint grid size-9 place-items-center rounded-xl bg-[#1d2436] [--glow:rgb(122_240_200/.25)] [--glyph-accent:var(--color-mint)]"
                      style={at(0.4 + i * 0.9)}
                    >
                      {icon}
                    </span>
                  </Scene>
                  <div>
                    <h3 className="text-base font-semibold text-white">{title}</h3>
                    <p className="mt-1 text-sm text-[#9aa2b5]">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Arrive>
    </section>
  );
}
