import type { Metadata } from "next";
import type { CSSProperties } from "react";

import { cn } from "@/lib/cn";

import { DemoVideo } from "../demo-video";
import { CONTAINER, TYPE } from "../layout-parts";

export const metadata: Metadata = {
  title: "See HireLoop work",
  description:
    "A narrated demo of HireLoop on a real install, and which job sites the Chrome extension fills today.",
  alternates: { canonical: "/demo" },
};

type Tone = "live" | "partly" | "practice" | "effort";
type Site = { name: string; status: string; tone: Tone; detail: string };

/** The status badge's colours: green for checked live, down to grey. */
const TONE: Record<Tone, string> = {
  live: "bg-emerald-50 text-emerald-700",
  partly: "bg-amber-50 text-amber-700",
  practice: "bg-slate-100 text-slate-600",
  effort: "bg-slate-100 text-slate-600",
};

/**
 * Which hiring systems the extension has filled, and how sure we are. Only
 * a site a real posting was filled on (stopping before Submit) is "checked
 * on a live posting"; the rest pass on practice pages built from how those
 * sites behave. Update a row when a live run says more (extension/README.md
 * keeps the details).
 */
const SITES: Site[] = [
  {
    name: "Greenhouse",
    status: "Checked on a live posting",
    tone: "live",
    detail:
      "Name, email, phone, resume, school, degree, links and the voluntary questions. A location search box can be left for you.",
  },
  {
    name: "Ashby",
    status: "Checked on a live posting",
    tone: "live",
    detail:
      "Name, email, phone, resume, degree, field of study, graduation date, LinkedIn and the voluntary questions (the Quora posting in the video). Its date calendar can stay open after the fill.",
  },
  {
    name: "Workday",
    status: "Partly checked live",
    tone: "partly",
    detail:
      "Account creation and the first steps were checked on a live posting. The later steps (experience, education, questions) are tested on a practice copy so far.",
  },
  {
    name: "Lever, SmartRecruiters, iCIMS, Taleo",
    status: "Practice pages only",
    tone: "practice",
    detail: "Tested on practice pages built from how these sites work, not yet on a live posting.",
  },
  {
    name: "A company's own form",
    status: "Best effort",
    tone: "effort",
    detail:
      "It reads each field's label, fills what it recognizes and flags the rest. Check every field.",
  },
];

/**
 * PLACEHOLDER reviews (the user's ask, 2026-12-12: "as a placeholder"). None
 * is from a real person: each card says "Example review" and names no one.
 * Swap in real quotes (with the person's OK) and drop `example` when there
 * are some; set `REVIEWS_SHOWN` to false to take the section off.
 */
const REVIEWS_SHOWN = true;
const REVIEWS: { quote: string; who: string; example: boolean }[] = [
  {
    quote:
      "The extension filled most of a Greenhouse application in seconds and left the written questions for me. I still pressed Submit myself.",
    who: "Sample user, new grad",
    example: true,
  },
  {
    quote: "I like that it runs on my own computer. My resume and answers never leave it.",
    who: "Sample user, career changer",
    example: true,
  },
  {
    quote:
      "Tailor My Resume and the ATS score showed me which skills a posting wanted before I applied.",
    who: "Sample user, software engineer",
    example: true,
  },
];

/**
 * /demo, "See HireLoop work": the narrated demo video, then which job sites
 * the extension fills today. Linked on its own at the very bottom of the
 * footer. The user moved the video here from under the home page's hero and
 * asked for the site list (2026-12-12).
 */
export default function DemoPage() {
  return (
    <main id="main" className="flex-1">
      <DemoVideo heading="h1" />

      <section aria-labelledby="demo-sites-title" className="pb-20 sm:pb-28">
        <div className={cn(CONTAINER, "mx-auto max-w-3xl")}>
          <h2 id="demo-sites-title" className={cn(TYPE.card, "text-ink")}>
            Which job sites it works on
          </h2>
          <p className="text-ink-muted mt-3 text-base leading-relaxed">
            The Chrome extension fills job applications from your own HireLoop data. It never
            presses Submit or Create Account, never touches a CAPTCHA, and leaves anything it has no
            saved answer for, such as written questions, for you.
          </p>
        </div>
        {/* A bar that scrolls sideways (the user's ask, 2026-12-12): each site a
            card, the row drawn twice for a seamless loop (`.drift-row`,
            landing.css), paused while the pointer is on it so a card can be
            read. With reduced motion it stands still and scrolls by hand. */}
        <div className="sites-bar mt-10 overflow-hidden [mask-image:linear-gradient(90deg,transparent,black_6%,black_94%,transparent)]">
          <ul
            className="drift-row flex w-max gap-4 px-2 py-2"
            style={{ "--drift": "60s" } as CSSProperties}
            aria-label="Job sites"
          >
            {[0, 1].map((copy) =>
              SITES.map((site) => (
                <li
                  key={`${copy}-${site.name}`}
                  aria-hidden={copy === 1 || undefined}
                  className="border-border bg-surface w-72 shrink-0 rounded-2xl border p-5 sm:w-80"
                >
                  <p className="text-ink font-medium">{site.name}</p>
                  <p
                    className={cn(
                      "mt-1 inline-block rounded-full px-2.5 py-0.5 text-xs font-medium",
                      TONE[site.tone],
                    )}
                  >
                    {site.status}
                  </p>
                  <p className="text-ink-muted mt-3 text-sm leading-relaxed">{site.detail}</p>
                </li>
              )),
            )}
          </ul>
        </div>
      </section>

      {REVIEWS_SHOWN && (
        <section aria-labelledby="demo-reviews-title" className="pb-20 sm:pb-28">
          <div className={cn(CONTAINER, "mx-auto max-w-5xl")}>
            <h2 id="demo-reviews-title" className={cn(TYPE.card, "text-ink text-center")}>
              What people say
            </h2>
            <ul className="mt-8 grid gap-4 md:grid-cols-3">
              {REVIEWS.map((review) => (
                <li key={review.quote} className="border-border bg-surface rounded-2xl border p-5">
                  {review.example && (
                    <p className="inline-block rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                      Example review
                    </p>
                  )}
                  <blockquote className="text-ink mt-3 text-base leading-relaxed">
                    &ldquo;{review.quote}&rdquo;
                  </blockquote>
                  <p className="text-ink-meta mt-4 text-sm">{review.who}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </main>
  );
}
