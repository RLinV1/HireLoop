import type { Metadata } from "next";

import { cn } from "@/lib/cn";

import { DemoVideo } from "../demo-video";
import { CONTAINER, TYPE } from "../layout-parts";

export const metadata: Metadata = {
  title: "See HireLoop work",
  description:
    "A narrated demo of HireLoop on a real install, and which job sites the Chrome extension fills today.",
  alternates: { canonical: "/demo" },
};

type Site = { name: string; status: string; detail: string };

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
    detail:
      "Name, email, phone, resume, school, degree, links and the voluntary questions. A location search box can be left for you.",
  },
  {
    name: "Ashby",
    status: "Checked on a live posting",
    detail:
      "Name, email, phone, resume, degree, field of study, graduation date, LinkedIn and the voluntary questions (the Quora posting in the video). Its date calendar can stay open after the fill.",
  },
  {
    name: "Workday",
    status: "Partly checked live",
    detail:
      "Account creation and the first steps were checked on a live posting. The later steps (experience, education, questions) are tested on a practice copy so far.",
  },
  {
    name: "Lever, SmartRecruiters, iCIMS, Taleo",
    status: "Practice pages only",
    detail: "Tested on practice pages built from how these sites work, not yet on a live posting.",
  },
  {
    name: "A company's own form",
    status: "Best effort",
    detail:
      "It reads each field's label, fills what it recognizes and flags the rest. Check every field.",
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
          <ul className="border-border mt-8 divide-y divide-slate-900/10 rounded-2xl border">
            {SITES.map((site) => (
              <li
                key={site.name}
                className="grid gap-1 px-5 py-4 sm:grid-cols-[12rem_1fr] sm:gap-6"
              >
                <div>
                  <p className="text-ink font-medium">{site.name}</p>
                  <p className="text-ink-meta text-sm">{site.status}</p>
                </div>
                <p className="text-ink-muted text-sm leading-relaxed">{site.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
