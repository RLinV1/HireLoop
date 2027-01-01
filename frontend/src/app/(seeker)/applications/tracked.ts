import "server-only";

import { connection } from "next/server";

import { apiGet } from "@/lib/api";
import { extractErrorMessage } from "@/lib/auth";
import type { SentResume } from "@/lib/sent-resume-actions";
import { getApplicantSession } from "@/lib/session";
import { webHref } from "@/lib/web-href";

import type { ApplicationStage } from "../auto-apply/actions";
import { getApplications, type Application as Stored } from "../auto-apply/applications";
import {
  formatJobType,
  formatPlaces,
  formatSalary,
  formatWorkStyle,
  placesOf,
} from "../jobs/format";
import { getTailoredJobIds, type JobListing, type ListingSalaryPeriod } from "../jobs/listings";
import { sortKey, type Application, type ApplicationEvent } from "../tracker";
import { jobLogo } from "@/lib/job-logo";
import { siteLabel } from "@/lib/job-source";
import { externalHref } from "@/lib/path-segment";
import { continueLinkOf } from "../continue-link";
import { PAGE, readPages } from "./pages";
import { whatDiffers } from "./same-title";
import { sentOn, trackerStage } from "./tracker-stage";

/** The stages the tracker lists: everything not sent yet, shown as In
 *  Progress (`trackerStage`), applied and every stage after it (KAN-413).
 *  Skipped stays on auto apply's page. */
const TRACKED = [
  "saved",
  "in_progress",
  "queued",
  "needs_you",
  "applied",
  "interviewing",
  "offer",
  "rejected",
] as const;
type Tracked = Exclude<ApplicationStage, "skipped">;

/**
 * The seeker's saved and applied jobs, live (KAN-261): a job's Save button
 * and its Applied button (or auto apply's Submitted) write them, and the
 * API's application list reads them back (GET .../applications
 * ?stage=saved&stage=applied&...&scored=true, backend/app/routers/auto_apply.py),
 * each with the Jobs page's match score. Interviewing, Offer and Rejected
 * (KAN-413) come from the stage menu and from events added on the
 * application's page; the events themselves are one more read (GET
 * .../events, `getEvents`), joined here by job id. Server-only,
 * as every read forwards the session's token. ./data.ts caches it per
 * request.
 *
 * A failed read is an error, never stand-in cards (backend/CLAUDE.md): the
 * page says they aren't loading.
 *
 * The resume each one went out with is the application's own
 * (`sent_resume`, KAN-267): "Did You Apply?" and auto apply name it, so it
 * is the one the student said they sent, not just the last sent to the
 * posting. Null when none was sent or it was deleted since.
 *
 * `tailored` marks a job the student has a tailored resume for (KAN-217,
 * the list's and grid's Tailored chip), read from the built resumes beside
 * the applications; an unscored read (Home) shows no chip, so it skips it.
 */
export async function getTracked({ scored = true }: { scored?: boolean } = {}): Promise<
  { applications: Application[]; error: null } | { applications: null; error: string }
> {
  const [{ applications, error }, events, tailoredIds] = await Promise.all([
    getApplications(TRACKED, { scored }),
    getEvents(),
    scored ? getTailoredJobIds() : Promise.resolve([]),
  ]);
  const tailored = new Set(tailoredIds);
  if (applications == null) return { applications: null, error };
  // Never the applications without their events: an interview missing from
  // the page would read as no interview.
  if (events.error != null) return { applications: null, error: events.error };
  const apart = whatDiffers(
    applications.map(({ job, open }) => ({
      id: job.id,
      role: job.title,
      company: job.company,
      location: placeOf(job),
      open,
      postedAt: job.posted_at,
      applyUrl: job.apply_url,
    })),
  );
  return {
    applications: applications.map((stored) => ({
      ...toApplication(stored, stored.sent_resume ?? null, events.byJob.get(stored.job.id) ?? []),
      tailored: tailored.has(stored.job.id),
      apart: apart.get(stored.job.id),
    })),
    error: null,
  };
}

/** One event as the API sends it (backend `schemas/tracker.py`). */
type StoredEvent = {
  id: string;
  job_id: string | null;
  kind: "confirmation" | "assessment" | "interview" | "offer" | "rejection" | "other";
  title: string;
  at: string | null;
  ends_at?: string | null;
  on_day: string | null;
  note: string | null;
  meeting_url: string | null;
  sender?: string | null;
  gmail_message_id?: string | null;
  source: "manual" | "gmail";
  created_at: string;
};

/** The tracker's kind for each of the API's: an assessment keeps its own
 *  (KAN-429; it was folded into a deadline with closing dates), and
 *  anything else is a follow-up, Applied's violet. */
const KIND: Record<StoredEvent["kind"], ApplicationEvent["kind"]> = {
  interview: "interview",
  offer: "offer",
  rejection: "rejection",
  assessment: "assessment",
  other: "follow-up",
  confirmation: "follow-up",
};

/** The seeker's events in one status (GET .../events?status=), newest added
 *  first, every page: the Tracker needs them all, or an interview goes
 *  missing. Null with the reason when a read failed. */
async function readEvents(
  status: "accepted" | "proposed",
): Promise<{ events: StoredEvent[]; error: null } | { events: null; error: string }> {
  const { rows, error } = await readList<StoredEvent>("/events", { status });
  return rows == null ? { events: null, error } : { events: rows, error: null };
}

class ReadFailed extends Error {}

async function readList<Row extends { id: string }>(
  path: string,
  filters: Record<string, string>,
  enough?: (rows: Row[]) => boolean,
  size?: number,
): Promise<{ rows: Row[]; error: null } | { rows: null; error: string }> {
  await connection();
  try {
    const { id, token } = await getApplicantSession();
    const rows = await readPages<Row>(
      async (limit, before) => {
        const query = new URLSearchParams({ ...filters, limit: String(limit) });
        if (before) query.set("before", before);
        const res = await apiGet(`/applicants/${id}${path}?${query}`, token);
        if (!res.ok) throw new ReadFailed(await extractErrorMessage(res));
        return (await res.json()) as Row[];
      },
      enough,
      size,
    );
    return { rows, error: null };
  } catch (error) {
    return {
      rows: null,
      error: error instanceof ReadFailed ? error.message : "Could not reach the server.",
    };
  }
}

/** One event as the tracker draws it. Exactly one of `at` and `on_day` is
 *  set: an instant, or a bare date the tracker draws as a whole day. */
function toEvent(event: StoredEvent): ApplicationEvent {
  return {
    id: event.id,
    kind: KIND[event.kind],
    title: event.title,
    at: event.at ?? event.on_day ?? "",
    endsAt: event.ends_at ?? null,
    note: event.note,
    // Only a web address becomes the Join Meeting link (@/lib/web-href).
    meetingUrl: webHref(event.meeting_url),
    source: event.source,
    emailKind: event.kind,
    receivedAt: event.created_at,
  };
}

/** The seeker's accepted events (soonest first), by job id. */
async function getEvents(): Promise<
  { byJob: Map<string, ApplicationEvent[]>; error: null } | { byJob: null; error: string }
> {
  const { events, error } = await readEvents("accepted");
  if (events == null) return { byJob: null, error };
  const byJob = new Map<string, ApplicationEvent[]>();
  for (const event of events) {
    if (!event.job_id) continue;
    byJob.set(event.job_id, [...(byJob.get(event.job_id) ?? []), toEvent(event)]);
  }
  for (const own of byJob.values()) own.sort((a, b) => sortKey(a.at) - sortKey(b.at));
  return { byJob, error: null };
}

/** An update: an event the email tracker proposed from one email, waiting
 *  for the student (docs/email_tracker.md, the Updates table). `jobId` is
 *  null for one that matched no application; `emailKind` names the email. */
export type Update = ApplicationEvent & {
  id: string;
  jobId: string | null;
  emailKind: StoredEvent["kind"];
  sender: string | null;
  messageId: string | null;
};

/** The seeker's updates, newest first (GET .../events?status=proposed). A
 *  failed read is null: the Updates table and an application's Emails then
 *  show none waiting, since an update is news, not the tracker's record. */
export async function getUpdates(): Promise<Update[] | null> {
  const { events } = await readEvents("proposed");
  return (
    events?.map((event) => ({
      ...toEvent(event),
      id: event.id,
      jobId: event.job_id,
      emailKind: event.kind,
      sender: event.sender ?? null,
      messageId: event.gmail_message_id ?? null,
    })) ?? null
  );
}

/** An email in the Inbox: an event read from email, whatever became of
 *  it. `status` proposed means it waits for the student (it would move its
 *  application, or matched none); accepted is on the tracker; dismissed was
 *  left off it. `jobId` null matched no application. */
export type Email = ApplicationEvent & {
  id: string;
  jobId: string | null;
  emailKind: StoredEvent["kind"];
  status: "proposed" | "accepted" | "dismissed";
  receivedAt: string;
  /** When the student first read it; null is unread (KAN-427). */
  readAt: string | null;
};

type StoredEmail = StoredEvent & { status: Email["status"]; read_at: string | null };

function toEmail(event: StoredEmail): Email {
  return {
    ...toEvent(event),
    id: event.id,
    jobId: event.job_id,
    emailKind: event.kind,
    status: event.status,
    receivedAt: event.created_at,
    readAt: event.read_at,
  };
}

/** The seeker's emails, newest first (GET .../emails), for the Inbox: at
 *  least `shown` of them, and on to the open one. A failed read is an error,
 *  never an empty inbox, which would say no employer wrote. */
export async function getEmails(
  shown: number,
  open: string | null,
): Promise<{ emails: Email[]; error: null } | { emails: null; error: string }> {
  const { rows, error } = await readList<StoredEmail>(
    "/emails",
    {},
    (read) => read.length >= shown && (!open || read.some(({ id }) => id === open)),
    PAGE,
  );
  return rows == null ? { emails: null, error } : { emails: rows.map(toEmail), error: null };
}

/** One application's emails, for its Emails tab; null when the read failed. */
export async function getJobEmails(jobId: string): Promise<Email[] | null> {
  const { rows } = await readList<StoredEmail>("/emails", { job_id: jobId });
  return rows?.map(toEmail) ?? null;
}

export type EmailCounts = { total: number; unread: number };

export async function getEmailCounts(): Promise<EmailCounts | null> {
  await connection();
  try {
    const { id, token } = await getApplicantSession();
    const res = await apiGet(`/applicants/${id}/emails/count`, token);
    return res.ok ? ((await res.json()) as EmailCounts) : null;
  } catch {
    return null;
  }
}

/** Where the job is, as the Jobs page's card prints it ("Bellevue, WA +2
 *  more"). The work style is a column of its own (KAN-256), so it is no
 *  longer the fallback here. */
function placeOf(job: JobListing) {
  return formatPlaces(job.location_label ?? job.location);
}

/** Its pay, as the Jobs page's card prints it ("$40 - $50/hr"); null when the
 *  posting states none. */
function payOf(job: JobListing) {
  if (!job.salary_currency || !job.salary_period) return null;
  return formatSalary({
    salary: job.salary ?? undefined,
    salaryMin: job.salary_min ?? undefined,
    salaryMax: job.salary_max ?? undefined,
    salaryCurrency: job.salary_currency,
    salaryPeriod: job.salary_period,
  });
}

/** Pay periods in a year, to put an hourly and a yearly pay on one scale. */
const PER_YEAR: Record<ListingSalaryPeriod, number> = { hour: 2080, week: 52, month: 12, year: 1 };

/** The top of its pay as a yearly figure, for the list's Salary sort
 *  (KAN-282); null when `payOf` prints nothing. The currency is ignored:
 *  nearly every posting is in USD. */
function payPerYearOf(job: JobListing) {
  const top = job.salary_max ?? job.salary ?? job.salary_min;
  if (top == null || !job.salary_currency || !job.salary_period) return null;
  return top * PER_YEAR[job.salary_period];
}

/** One stored application as a tracker card, with the resume it sent. */
function toApplication(
  {
    job,
    stage,
    added_at,
    applied_at,
    apply_by,
    notes,
    follow_up_dismissed_at,
    closes_at,
    offer,
    open,
    match,
    highlights,
    ticked_consents,
  }: Stored<Tracked>,
  sent: SentResume | null,
  events: ApplicationEvent[],
) {
  return {
    id: job.id,
    role: job.title,
    company: job.company,
    logoUrl: jobLogo(job),
    // A closed posting's page is gone, so its card links nowhere.
    jobHref: open ? `/jobs/${encodeURIComponent(job.id)}` : undefined,
    stage: trackerStage(stage),
    storedStage: stage,
    status: open ? undefined : "Posting Closed",
    open,
    location: placeOf(job),
    places: placesOf(job.location_label ?? job.location),
    workModel: job.work_style ? formatWorkStyle(job.work_style) : null,
    track: job.job_type ? formatJobType(job.job_type) : null,
    source: siteLabel(job),
    continueHref: continueLinkOf(job.apply_url, open),
    postingHref: continueLinkOf(job.apply_url, open),
    applyHref: externalHref(job.apply_url),
    pay: payOf(job),
    payPerYear: payPerYearOf(job),
    resume: sent?.name ?? null,
    sentResume: sent && {
      id: sent.id,
      name: sent.name,
      format: sent.format,
      choice: sent.built_resume_id
        ? `built:${sent.built_resume_id}`
        : sent.uploaded_resume_id && `uploaded:${sent.uploaded_resume_id}`,
    },
    // The Jobs page's own score for the job posting (KAN-256), so a card
    // never disagrees with the feed.
    match: match ?? null,
    highlights: highlights ?? [],
    savedOn: added_at,
    appliedOn: sentOn(stage, applied_at),
    applyBy: apply_by ?? null,
    notes: notes ?? "",
    followUpDismissed: follow_up_dismissed_at != null,
    closesAt: closes_at ?? null,
    offer: offer ?? null,
    events,
    tickedConsents: ticked_consents ?? [],
  } satisfies Application;
}
