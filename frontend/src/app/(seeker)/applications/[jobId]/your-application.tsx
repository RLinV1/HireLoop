import { ChatTextIcon } from "@phosphor-icons/react/ssr";
import { Fragment, type ReactNode } from "react";

import { FileIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import { Section } from "@/components/ui/section";
import { SectionHeading } from "@/components/ui/section-heading";
import { SectionLink } from "@/components/ui/section-link";
import { cn } from "@/lib/cn";
import { hasConnections, type Connections } from "@/lib/connections";
import type { SentResume } from "@/lib/sent-resume-actions";

import { hasApplied } from "../../applied";
import type { JobListing } from "../../jobs/listings";
import { LocalDate } from "../../local-time";
import { STAGE_COLOR, type StageKey } from "../../stage-colors";
import {
  eventsOf,
  isUpcoming,
  nextEvent,
  sortKey,
  type Application,
  type TimelineStep,
} from "../../tracker";
import { PickSentResume } from "../pick-sent-resume";
import { Timeline } from "../timeline";
import { SentResumeRow } from "../view-resume";
import { splitAnswers } from "./key-answers";
import { SentLetterRow } from "./sent-letter";
import { ApplyBy } from "./apply-by";
import { Notes } from "./notes";
import { peopleToShow } from "./overview";
import { ONE_ACTION_MS, sentFiles } from "./sent-files";
import { EmptySlot } from "./empty-slot";
import { StageMenu, TrackerEvents } from "./tracker-controls";

const DAY_MS = 24 * 60 * 60 * 1000;

/** One question the application asked and the answer it sent, as HireLoop
 *  Auto Apply filled it (W11, routers/sent_applications.py); `ai` on an
 *  answer AI wrote. A multi-select's answer is the options picked. */
export type SentAnswer = { question: string; answer: string | string[]; ai: boolean };
/** What the application page read: the answers kept (a draft while the
 *  application was not sent) and the frozen cover letter, null when none
 *  was kept, "failed" when the read failed. */
export type SentAnswers =
  | { answers: SentAnswer[]; draft: boolean; coverLetter: { name: string; text: string } | null }
  | null
  | "failed";

/** The status line's headline: where the application stands, in a few words. */
const HEADLINE: Record<StageKey, string> = {
  in_progress: "Not Submitted Yet",
  applied: "Waiting to Hear Back",
  interviewing: "In Interviews",
  offer: "You Have an Offer",
  rejected: "Not Moving Forward",
};

/** Days from `from` to `to`, rounded, never below 0. Counted in elapsed
 *  time, not calendar days, so the server needs no time zone to say it.
 *  Rounded rather than cut, as the header's "Posted 8 days ago" is: cut,
 *  an application sent 47 hours ago read as waiting 1 day. */
function daysBetween(from: string, to: string | Date) {
  const end = typeof to === "string" ? sortKey(to) : to.getTime();
  return Math.max(0, Math.round((end - sortKey(from)) / DAY_MS));
}

type Sent = {
  app: Application;
  /** The sent resumes linked to this job posting, newest first. */
  sent: SentResume[];
  /** What the application sent (null: none kept, as for one sent another way). */
  answers: SentAnswers;
};

/**
 * The Progress tab, the page's home (Raymond's call, 2026-12-31): where the
 * application stands on one tinted line, the seeker's notes, then a short
 * look at the Events, Answers and Connections tabs, each with its way there.
 *
 * ONE LINE, FACTS ONLY. The card held a title, a timeline, two stat tiles
 * and the match ring until then, and took the whole first screen. The
 * timeline moved to Events and the ring to Job Description. TINTED BY ITS
 * STAGE (the board column's panel), so it reads as the seeker's record.
 */
export function ProgressTab({
  app,
  job,
  sent: kept,
  answers,
  connections,
  now,
  base,
}: Sent & {
  job: JobListing | null;
  connections: Connections | null;
  now: Date;
  /** The page's own address, with no query. */
  base: string;
}) {
  const sent = sentFiles(kept, app.sentResume?.id ?? null, app.appliedOn);
  const steps = timeline(app, sent, now);
  const { people, more } = peopleToShow(connections);
  const saved = answers && answers !== "failed" ? answers : null;
  const files = [...sent.map((resume) => resume.name), saved?.coverLetter?.name].filter(
    (name) => name != null,
  );

  return (
    <>
      <Card
        as="section"
        aria-label="Your Application"
        className={cn("mt-5", STAGE_COLOR[app.stage].panel)}
      >
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {/* The stage, once, in the stage menu (KAN-413): its glyph and
              name, and the student says where it stands once the
              employer answers. */}
          <StageMenu jobId={app.id} stage={app.stage} stored={app.storedStage} />
          <div className="min-w-0 flex-1 basis-64">
            <h2 className="text-subtitle text-ink">{HEADLINE[app.stage]}</h2>
            <p className="text-note text-ink-meta">
              <Standing app={app} job={job} now={now} />
            </p>
          </div>
          {app.stage === "offer" && (
            <ButtonLink href="/applications/offers" variant="secondary" size="sm">
              Offer Details
            </ButtonLink>
          )}
        </div>
      </Card>

      <Notes key={app.id} jobId={app.id} notes={app.notes ?? ""} />

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <Summary title="Events" href={`${base}?tab=events`}>
          {steps.length > 0 ? (
            <Timeline steps={steps.slice(-4)} />
          ) : (
            <p className="text-body text-ink-meta">No events yet.</p>
          )}
        </Summary>
        <Summary title="Answers" href={`${base}?tab=answers`}>
          {answers === "failed" ? (
            <p className="text-body text-ink-meta">Your answers aren&apos;t loading right now.</p>
          ) : (
            <ul className="text-body text-ink flex flex-col gap-2">
              <li>{countOf(saved?.answers.length ?? 0, "answer", "answers")}</li>
              {files.map((name, i) => (
                <li key={i} className="flex items-center gap-2">
                  <FileIcon className="text-ink-meta size-4 shrink-0" />
                  <span className="min-w-0 break-words">{name}</span>
                </li>
              ))}
              {files.length === 0 && <li className="text-ink-meta">No file sent yet</li>}
            </ul>
          )}
        </Summary>
        <Summary title="Connections" href={`${base}?tab=connections`}>
          {people.length > 0 ? (
            <ul className="text-body flex flex-col gap-2">
              {people.map((person) => (
                <li key={person.name}>
                  <span className="text-ink block break-words">{person.name}</span>
                  <span className="text-note text-ink-meta block break-words">{person.about}</span>
                </li>
              ))}
              {more > 0 && <li className="text-ink-meta">{more} more</li>}
            </ul>
          ) : (
            <p className="text-body text-ink-meta">
              {connections == null
                ? "Your connections aren't loading right now."
                : hasConnections(connections)
                  ? "Nobody yet. Open Connections for links that find people."
                  : "No connections for this job."}
            </p>
          )}
        </Summary>
      </div>
    </>
  );
}

function Standing({ app, job, now }: { app: Application; job: JobListing | null; now: Date }) {
  const posted = !app.appliedOn && job?.posted_at;
  const facts: ReactNode[] = [
    app.appliedOn ? (
      <>
        Applied <LocalDate at={app.appliedOn} /> ({daysAgo(app.appliedOn, now)})
      </>
    ) : (
      <>
        Added <LocalDate at={app.savedOn} />
      </>
    ),
    posted && `Posted ${daysAgo(posted, now)}`,
    app.open != null && (app.open ? "Posting open" : "Posting closed"),
    // The hiring system its posting is on, which the Tracker's table
    // showed as Source until 2026-11-05.
    app.source,
    app.resume ? `Sent ${app.resume}` : "No resume sent through HireLoop",
  ];
  return facts.filter(Boolean).map((fact, i) => (
    <Fragment key={i}>
      {i > 0 && " · "}
      {fact}
    </Fragment>
  ));
}

function daysAgo(at: string, now: Date) {
  const days = daysBetween(at, now);
  return days === 0 ? "today" : `${countOf(days, "day", "days")} ago`;
}

const countOf = (count: number, one: string, many: string) =>
  `${count} ${count === 1 ? one : many}`;

function Summary({ title, href, children }: { title: string; href: string; children: ReactNode }) {
  return (
    <Card as="section" aria-label={title} className="flex flex-col gap-3">
      <SectionHeading
        action={
          <SectionLink shallow href={href} label={`View all ${title.toLowerCase()}`}>
            View All
          </SectionLink>
        }
      >
        {title}
      </SectionHeading>
      {children}
    </Card>
  );
}

/** The Events tab: the whole timeline, the day to apply by, then the events to add, read and delete. */
export function EventsTab({ app, sent, now }: Pick<Sent, "app" | "sent"> & { now: Date }) {
  const steps = timeline(app, sentFiles(sent, app.sentResume?.id ?? null, app.appliedOn), now);
  return (
    <>
      {steps.length > 0 && (
        <Card padding="lg" className="mt-5">
          <Timeline steps={steps} horizontal />
        </Card>
      )}
      {/* Before it goes in, the student's own day to apply by
          (KAN-429), which the Calendar shows. */}
      {!app.appliedOn && (
        <Card padding="lg" className="mt-5">
          <ApplyBy jobId={app.id} applyBy={app.applyBy ?? null} closesAt={app.closesAt ?? null} />
        </Card>
      )}
      <TrackerEvents jobId={app.id} events={app.events} />
    </>
  );
}

/**
 * WHAT YOU SENT (KAN-317): the resume as the Resumes view draws its
 * rows, then the answers the application asked for, in one white
 * card under the heading, built as Interviews & Dates above it is
 * (KAN-824: `Section`, an elevated `Card`, `EmptySlot`).
 * Answers are not stored yet; the empty line holds their place so
 * the section's shape does not change when they arrive. The empty
 * slots were the upload dropzone's dashed outline on the grey
 * ground until 2026-11-10, and read as places to drop a file.
 * W11: HireLoop Auto Apply keeps each form's answers here at the
 * student's Submit, so its Mac keeps none; an application sent
 * another way keeps the empty line. One still in progress says the
 * answers are kept once it is submitted.
 */
export function AnswersTab({ app, sent: kept, answers }: Sent) {
  const sent = sentFiles(kept, app.sentResume?.id ?? null, app.appliedOn);
  const { key, rest } = splitAnswers(answers && answers !== "failed" ? answers.answers : []);
  return (
    <Section title={sentTitle(app.stage, answers)}>
      <Card padding="lg" className="mt-3">
        {answers === "failed" ? (
          <LoadFailed title="Your Answers Aren't Loading Right Now" compact>
            We couldn&apos;t reach what this application sent. Try again in a few minutes.
          </LoadFailed>
        ) : (
          <>
            {answers && answers.draft && (
              <p className="text-body text-ink-meta mb-4">
                {app.stage === "in_progress"
                  ? "HireLoop saves these as you fill in the form. Nothing has been sent to the employer."
                  : "HireLoop saved these while you filled in the form, before you applied."}
              </p>
            )}
            {key.length > 0 && (
              <>
                <h3 className="text-label text-ink font-semibold">Key Information</h3>
                <AnswerList answers={key} labelled />
              </>
            )}
            <div
              className={cn("flex items-center justify-between gap-2", key.length > 0 && "mt-5")}
            >
              <h3 className="text-label text-ink font-semibold">Files</h3>
              {hasApplied(app.storedStage) && (
                <PickSentResume
                  app={app}
                  label={app.sentResume ? "Change Resume" : "Select Resume"}
                />
              )}
            </div>
            {sent.length > 0 || answers?.coverLetter ? (
              <ul>
                {sent.map((resume) => (
                  <SentResumeRow
                    key={resume.id}
                    resume={resume}
                    appliedWith={app.sentResume?.id === resume.id}
                  />
                ))}
                {answers?.coverLetter && (
                  <SentLetterRow name={answers.coverLetter.name} text={answers.coverLetter.text} />
                )}
              </ul>
            ) : (
              <EmptySlot icon={<FileIcon className="text-ink-meta size-5" />} className="mt-2">
                {app.stage === "in_progress" ? "No file sent yet" : "No resume recorded"}
              </EmptySlot>
            )}

            <h3 className="text-label text-ink mt-5 font-semibold">Answers</h3>
            {rest.length > 0 ? (
              <AnswerList answers={rest} />
            ) : (
              <EmptySlot
                icon={<ChatTextIcon aria-hidden className="text-ink-meta size-5" />}
                className="mt-2"
              >
                {app.stage === "in_progress"
                  ? "The answers show here as you fill in the form."
                  : "HireLoop keeps the answers of each application you fill with the extension here."}
              </EmptySlot>
            )}

            {/* The terms boxes HireLoop ticked:
                the site's terms, privacy policy or data processing only,
                so the student can see what was accepted for them. */}
            {(app.tickedConsents ?? []).length > 0 && (
              <>
                <h3 className="text-label text-ink mt-5 font-semibold">Boxes Ticked for You</h3>
                <ul className="text-body text-ink mt-2 flex list-disc flex-col gap-1 pl-5">
                  {(app.tickedConsents ?? []).map((label) => (
                    <li key={label}>{label}</li>
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </Card>
    </Section>
  );
}

function sentTitle(stage: StageKey, answers: SentAnswers) {
  if (stage === "in_progress") return "Answers So Far";
  return answers && answers !== "failed" && answers.draft
    ? "Answers Saved Before You Applied"
    : "What You Sent";
}

export function AnswerList({
  answers,
  labelled = false,
}: {
  answers: SentAnswer[];
  labelled?: boolean;
}) {
  return (
    <dl className="divide-border-subtle mt-2 flex flex-col divide-y">
      {answers.map((a, n) => (
        <div key={n} className="py-3 first:pt-0 last:pb-0">
          <dt className="text-body text-ink font-medium">{a.question}</dt>
          <dd className="text-body text-ink-muted break-words whitespace-pre-line">
            {Array.isArray(a.answer) ? a.answer.join("; ") : a.answer}
          </dd>
          {a.ai && !labelled && (
            <dd className="mt-1">
              <Badge tone="neutral">Written by HireLoop AI</Badge>
            </dd>
          )}
        </div>
      ))}
    </dl>
  );
}

/** A save closer than this to applying came from the same click: Yes on a
 *  job never saved writes both in one statement, at one time. Two minutes
 *  here once hid a real save made a minute before applying. */
const SAME_CLICK_MS = 5 * 1000;

/** The order of steps from one action, whatever their milliseconds say. */
const RANK: Partial<Record<TimelineStep["kind"], number>> = {
  in_progress: 0,
  sent: 1,
  applied: 2,
};

/**
 * In Progress, each resume sent, applied, then the application's events
 * (KAN-413), oldest first. An event still ahead is an empty ring, and the
 * first of those is marked Next (`nextEvent`), as the Calendar's panel
 * marks it.
 *
 * WHAT ONE ACTION WROTE IS ONE STEP (KAN-317). Apply writes the save, the
 * sent resume and the application within a second, in no fixed order, so
 * sorting by the millisecond once drew Sent, Saved, Applied, all at 3:02
 * PM: a resume sent before the job was saved. Now a resume sent with the
 * application is the Applied step's note, and a save from the same click
 * is left out, since the student never saved the job first. The save's
 * window is seconds, the resume's minutes: a student who saves and applies
 * a minute later did two things. Steps further apart keep their own dot;
 * a tie still sorts In Progress, Sent, Applied.
 */
function timeline(app: Application, sent: SentResume[], now: Date): TimelineStep[] {
  const applied = app.appliedOn ? sortKey(app.appliedOn) : null;
  const withApplying = (at: string, within = ONE_ACTION_MS) =>
    applied != null && Math.abs(sortKey(at) - applied) <= within;

  const steps: TimelineStep[] = [];
  if (!withApplying(app.savedOn, SAME_CLICK_MS)) {
    steps.push({
      id: "in_progress",
      kind: "in_progress",
      title: "In Progress",
      at: app.savedOn,
      state: "done",
    });
  }
  const alone = sent.filter((resume) => !withApplying(resume.created_at));
  for (const resume of alone) {
    steps.push({
      id: resume.id,
      kind: "sent",
      title: "Sent a Resume",
      at: resume.created_at,
      state: "done",
    });
  }
  if (app.appliedOn) {
    steps.push({
      id: "applied",
      kind: "applied",
      title: "Applied",
      at: app.appliedOn,
      // The Answers tab names the resume.
      note: alone.length < sent.length ? "Resume sent" : undefined,
      state: "done",
    });
  }
  const next = nextEvent(app, now);
  for (const event of eventsOf(app)) {
    if (event.kind === "applied") continue;
    steps.push({
      id: event.id,
      kind: event.kind,
      title: event.title,
      at: event.at,
      state: event.id === next?.id ? "next" : isUpcoming(event.at, now) ? "later" : "done",
    });
  }
  return steps.sort(
    (a, b) => sortKey(a.at) - sortKey(b.at) || (RANK[a.kind] ?? 0) - (RANK[b.kind] ?? 0),
  );
}
