import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { AtsScorePanel } from "@/components/ats-score/ats-score-panel";
import { CompanyLogo } from "@/components/company-logo";
import type { JobPosting } from "@/components/job-detail/data";
import { JobDetailHeader } from "@/components/job-detail/job-detail-header";
import { ExternalLinkIcon } from "@/components/icons";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import { Section } from "@/components/ui/section";
import { apiGet } from "@/lib/api";
import { cn } from "@/lib/cn";
import { hasConnections } from "@/lib/connections";
import { getInterviewPrep } from "@/lib/interview-prep-actions";
import { getApplicantSession, getCurrentAccount } from "@/lib/session";

import { hasApplied } from "../../applied";
import { getApplication } from "../../auto-apply/applications";
import { BackLink } from "../../back-link";
import { SEEKER_GUTTER } from "../../gutter";
import { INBOX_LIVE } from "../../inbox/live";
import { JobActionBar } from "../../jobs/[jobId]/action-bar";
import { CloseJobButton } from "../../jobs/close-job";
import {
  JOB_PAGE_WIDTH,
  JobViewActions,
  JobViewBody,
  JobCardActions,
  JobPanel,
  JobViewHeader,
  TailorLink,
  loadJobView,
  type KnownApplication,
} from "../../jobs/[jobId]/job-view";
import { getCompany, getConnections } from "../../jobs/[jobId]/company-tab";
import { ConnectionsSection } from "../../jobs/[jobId]/connections";
import { getJobListing } from "../../jobs/listings";
import { MatchRail } from "../../jobs/match-rail";
import type { Application } from "../../tracker";
import { ApplicationLink } from "../application-link";
import { getNow, getTracker } from "../data";
import { getJobEmails } from "../tracked";
import { EmailsTab } from "./emails-tab";
import { InterviewPrepTab } from "./interview-prep";
import { splitAnswers } from "./key-answers";
import { noDescription } from "./no-description";
import { ApplicationTabs, TabPanes } from "./tab-panes";
import {
  AnswerList,
  AnswersTab,
  EventsTab,
  ProgressTab,
  type SentAnswer,
  type SentAnswers,
} from "./your-application";

/**
 * The tab's title, "<role> at <company>", from the job posting's own read,
 * which the page makes too (fetch memoization keeps the two one request).
 * It came from the scored tracker read, and once the route has a
 * loading.tsx every visible link to it prefetches its head: each tracker
 * row in view would have run a scoring pass. A closed posting has no job
 * page (`GET /jobs/{id}` is a 404), so its title comes from the seeker's one
 * application instead, read unscored, and only one the tracker lists (saved,
 * applied or after): a queued one keeps the page's own name.
 */
export async function generateMetadata({
  params,
}: PageProps<"/applications/[jobId]">): Promise<Metadata> {
  const { jobId } = await params;
  const { job, error } = await getJobListing(jobId);
  if (job) return { title: `${job.title} at ${job.company}` };
  const closed = error == null ? await getTracked(jobId) : null;
  return { title: closed ? `${closed.job.title} at ${closed.job.company}` : "Application" };
}

/** The seeker's tracked application for a job the Jobs page doesn't have;
 *  null for one Auto Apply skipped. */
async function getTracked(jobId: string) {
  const app = await getApplication(jobId);
  return app?.stage === "skipped" ? null : app;
}

/** What the application sent, or the draft kept while it is in progress
 *  (W11, GET .../applications/{job_id}/sent); null when none was kept (404:
 *  an application sent another way), "failed" when it can't be read, which
 *  the card says: shown as none, a slow API read as lost answers. */
async function getSentAnswers(jobId: string): Promise<SentAnswers> {
  try {
    const { id, token } = await getApplicantSession();
    const res = await apiGet(
      `/applicants/${id}/applications/${encodeURIComponent(jobId)}/sent`,
      token,
    );
    if (res.status === 404) return null;
    if (!res.ok) return "failed";
    const kept = (await res.json()) as {
      answers: SentAnswer[];
      draft: boolean;
      cover_letter: { name: string; text: string } | null;
    };
    return { answers: kept.answers, draft: kept.draft, coverLetter: kept.cover_letter };
  } catch {
    return "failed";
  }
}

/**
 * /applications/[jobId] — one application in full (KAN-256), opened from its
 * row or card on /applications. It replaced the side panel there: the panel
 * had room for a timeline but not for the job itself.
 *
 * THE JOB'S OWN PAGE, WITH TABS. The action bar, the header and the Job
 * Description tab are the job page's own parts (../../jobs/[jobId]/job-view),
 * so the role looks exactly as it does on /jobs/[jobId]; only Back goes to
 * Applications. The tabs sit under the header, a URL each, and move in
 * place (./tab-panes.tsx). Progress is the home: it shows the others in
 * short (./your-application.tsx). Job Description is About the Role alone
 * (`descriptionOnly`): the job page's sent and applied notes and its Key
 * Requirements card stay off.
 *
 * A saved job with an open posting keeps the job page's actions at the
 * bar's right end; an applied job has no use for Apply, Tailor, Save or Ask
 * Scout, so that end holds Open Application, the link back to the
 * employer's form.
 *
 * The application comes from the tracker's own read (`getTracker`, cached per
 * request), so the score, the resume and the stage match the list's row
 * exactly. The job's buttons take their stage and applied date from that row
 * too, not from the job page's own two reads for them. An id the seeker has
 * no saved or applied job for is not found.
 *
 * A CLOSED POSTING HAS NO JOB PAGE: `GET /jobs/{id}` answers 404 once it
 * closes. The header then says what the tracker knows (role, company, logo)
 * marked Closed, the description tab says it is gone, and the other tabs
 * still work.
 */
export default async function ApplicationPage({ params }: PageProps<"/applications/[jobId]">) {
  const { jobId } = await params;
  // The tracker's row says the stage and when it was applied, so the job's
  // loader takes them from it rather than asking the API twice more. Handed
  // over as a promise, so the tracker and the job's reads run together.
  const tracker = getTracker();
  const known: Promise<KnownApplication> = tracker.then(({ applications }) => {
    const row = applications?.find((a) => a.id === jobId);
    if (!row) return null;
    return {
      // A stage after applied (KAN-413) is applied to the job page's
      // buttons; saved and in progress are not.
      stage: hasApplied(row.storedStage) ? "applied" : row.storedStage,
      appliedAt: row.appliedOn,
    };
  });
  const [{ applications, error }, view, emails, answers, connections, company, account] =
    await Promise.all([
      tracker,
      // About the Role alone on its tab, so no Key Requirements read.
      loadJobView(jobId, { descriptionOnly: true, application: known }),
      // No emails are read while the Inbox is archived (KAN-428).
      INBOX_LIVE ? getJobEmails(jobId) : null,
      getSentAnswers(jobId),
      getConnections(jobId),
      getCompany(jobId),
      getCurrentAccount(),
    ]);
  const admin = account?.is_admin === true;
  const { job } = view;

  if (applications == null) {
    return (
      <div className={cn(JOB_PAGE_WIDTH, SEEKER_GUTTER)}>
        <BackToApplications />
        <LoadFailed
          title="This Application Isn't Loading Right Now"
          detail={process.env.NODE_ENV === "development" ? error : undefined}
        >
          We couldn&apos;t reach your saved and applied jobs. Try again in a few minutes.
        </LoadFailed>
      </div>
    );
  }

  const app = applications.find((a) => a.id === jobId);
  if (!app) notFound();
  const interviewing = app.stage === "interviewing";
  const prep = interviewing ? (await getInterviewPrep(jobId)).data : null;
  const written = answers && answers !== "failed" ? splitAnswers(answers.answers).rest : [];
  const base = `/applications/${encodeURIComponent(jobId)}`;
  const missing = noDescription(app);
  const description = job ? null : (await getTracked(jobId))?.description;
  // A saved or queued job with an open posting still has something to do:
  // Apply, Tailor, Save. The tabs sit beside Back either way, as the job page's do.
  const unstarted = app.storedStage === "saved" || app.storedStage === "queued";
  const actionable = job != null && unstarted;
  const added = job == null && app.open !== false;
  const continueHref =
    app.stage === "in_progress" && !unstarted ? (app.continueHref ?? null) : null;

  return (
    <div className={cn(JOB_PAGE_WIDTH, SEEKER_GUTTER)}>
      <JobActionBar back={<BackToApplications className="group/back" />}>
        {actionable && <JobViewActions view={view} job={job} />}
        {added && !hasApplied(app.storedStage) && (
          <TailorLink jobId={jobId} tailored={view.tailored} />
        )}
        {hasApplied(app.storedStage) && <ApplicationLink app={app} label="Open Application" />}
        {continueHref && (
          <a
            href={continueHref}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonClasses({ size: "sm", className: "shrink-0" })}
          >
            Continue Application
            <ExternalLinkIcon className="size-4" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        )}
      </JobActionBar>

      {job ? (
        <JobPanel
          header={
            <JobViewHeader
              job={job}
              actions={
                actionable ? (
                  <JobCardActions view={view} job={job} admin={admin} />
                ) : admin ? (
                  <CloseJobButton job={{ id: job.id, title: job.title, company: job.company }} />
                ) : undefined
              }
              match={view.match}
              companyKey={company?.key}
            />
          }
        />
      ) : (
        <JobDetailHeader
          posting={closedPosting(app)}
          tile={
            <CompanyLogo
              name={app.company}
              src={app.logoUrl}
              className="text-label rounded-control size-10"
            />
          }
        />
      )}

      <ApplicationTabs base={base} prep={interviewing} />

      {/* Every pane, drawn once; the tab shows one (./tab-panes.tsx). */}
      <TabPanes
        progress={
          <ProgressTab
            app={app}
            job={job}
            sent={view.sent}
            answers={answers}
            connections={connections}
            now={getNow()}
            base={base}
          />
        }
        events={<EventsTab app={app} sent={view.sent} now={getNow()} />}
        answers={<AnswersTab app={app} sent={view.sent} answers={answers} />}
        connections={
          connections == null ? (
            <LoadFailed title="Your Connections Aren't Loading Right Now">
              We couldn&apos;t reach them. Try again in a few minutes.
            </LoadFailed>
          ) : hasConnections(connections) ? (
            <ConnectionsSection
              target={{ jobId: app.id }}
              connections={connections}
              canDraft
              heading="h2"
              className="mt-5"
            />
          ) : (
            <p className="text-body text-ink-meta mt-5">No connections for this job.</p>
          )
        }
        prep={
          interviewing ? (
            <InterviewPrepTab jobId={app.id} company={app.company} initial={prep}>
              {written.length > 0 && (
                <Section title="What You Told Them">
                  <Card padding="lg" className="mt-3">
                    <AnswerList answers={written} />
                  </Card>
                </Section>
              )}
            </InterviewPrepTab>
          ) : null
        }
        emails={
          INBOX_LIVE && (
            <EmailsTab
              emails={emails}
              job={{
                id: app.id,
                role: app.role,
                company: app.company,
                logoUrl: app.logoUrl,
                stage: app.stage,
                appliedOn: app.appliedOn,
              }}
            />
          )
        }
        job={
          job ? (
            <JobPanel className="mt-6">
              <JobViewBody view={view} job={job} descriptionOnly />
            </JobPanel>
          ) : (
            <>
              {app.match != null && (
                <MatchRail
                  score={app.match}
                  highlights={app.highlights ?? []}
                  standalone
                  className="mt-5"
                />
              )}
              <Section title="Job Description">
                {description ? (
                  <p className="text-body text-ink mt-3 wrap-anywhere whitespace-pre-line">
                    {description}
                  </p>
                ) : (
                  <p className="text-body text-ink-meta mt-3">
                    {missing.closed ? (
                      "This posting has closed, so its description is no longer on HireLoop."
                    ) : (
                      <>
                        HireLoop doesn&apos;t have this job&apos;s description.
                        {missing.href && (
                          <>
                            {" "}
                            <a
                              href={missing.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-brand hover:text-brand-hover underline"
                            >
                              Open the posting
                              <span className="sr-only"> (opens in a new tab)</span>
                            </a>{" "}
                            to read it.
                          </>
                        )}
                      </>
                    )}
                  </p>
                )}
              </Section>
              {added && <AtsScorePanel jobPostingId={jobId} className="mt-8" />}
            </>
          )
        }
      />
    </div>
  );
}

/** Back to the page that opened this one, the Calendar or the tracker's
 *  list or board, else the tracker (../../back-link.tsx, KAN-363). It went
 *  to the tracker from everywhere. */
function BackToApplications({ className }: { className?: string }) {
  return (
    <BackLink parent={{ href: "/applications", name: "Tracker" }} named className={className} />
  );
}

/** What the header can say about a closed posting: the tracker's role,
 *  company and location, marked Closed. */
function closedPosting(app: Application): JobPosting {
  return {
    id: app.id,
    companyName: app.company,
    site: app.source,
    title: app.role,
    status: app.open === false ? "Closed" : "Open",
    jobType: "",
    workStyle: "",
    level: "",
    starts: "",
    locationCity: app.location ?? "",
    salary: app.pay ?? "",
    postedAt: "",
    updatedAt: "",
    companyAbout: "",
    about: "",
    responsibilities: [],
    qualifications: [],
  };
}
