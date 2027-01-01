import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { AtsScorePanel } from "@/components/ats-score/ats-score-panel";
import { cn } from "@/lib/cn";
import { hasConnections } from "@/lib/connections";
import { getCurrentAccount } from "@/lib/session";

import { getApplication } from "../../auto-apply/applications";
import { SEEKER_GUTTER } from "../../gutter";
import { ListingsError } from "../listing-card";
import { JobActionBar } from "./action-bar";
import { hasCompanyContent } from "./company-content";
import { CompanyTab } from "./company-tab";
import { companyFromPosting } from "./description";
import { ConnectionsSection } from "./connections";
import { JobTabPanes, JobTabs } from "./job-tabs";
import {
  JOB_COLUMN,
  JOB_PAGE_WIDTH,
  JobViewActions,
  JobViewBody,
  JobCardActions,
  JobPanel,
  JobViewHeader,
  loadJobView,
  type FromList,
} from "./job-view";
import { BackToJobs } from "./page-actions";
import { SimilarJobs } from "./similar-jobs";

/**
 * One job's page, as /jobs/[jobId] draws it (./page.tsx says what each part
 * does) and as the split view draws the list's first job on /jobs (KAN-519).
 *
 * `listed`: the job came from a list, so one that has closed since draws
 * nothing beside it, and its title is an h2 under the bar's "Jobs" h1. On its
 * own page it is not found. `fromList` is what that list's row already
 * holds, which the page then does not read again (./job-view.tsx, KAN-916).
 * A job the seeker added has no page here: its link opens their application.
 */
export async function JobPage({
  jobId,
  listed = false,
  fromList,
}: {
  jobId: string;
  listed?: boolean;
  fromList?: FromList;
}) {
  const [view, account] = await Promise.all([
    loadJobView(jobId, { fromList }),
    getCurrentAccount(),
  ]);
  const { job, error } = view;

  if (error != null) {
    return (
      <div className={cn(JOB_PAGE_WIDTH, SEEKER_GUTTER)}>
        <BackToJobs />
        <ListingsError error={error} retryHref={`/jobs/${encodeURIComponent(jobId)}`} />
      </div>
    );
  }
  if (job == null) {
    if (listed) return null;
    if ((await getApplication(jobId))?.open) redirect(`/applications/${encodeURIComponent(jobId)}`);
    notFound();
  }

  const about = job.description ? companyFromPosting(job.description, job.company) : null;
  const hasCompany = hasCompanyContent({
    company: view.company,
    about: about != null,
  });

  const withConnections = hasConnections(view.connections);
  const shown = [
    "overview" as const,
    ...(view.applied ? ["ats" as const] : []),
    ...(withConnections ? ["connections" as const] : []),
    ...(hasCompany ? ["company" as const] : []),
  ];

  // The actions, header and body are ./job-view's, which the application's
  // own page (/applications/[jobId]) draws too.
  return (
    <div className={cn(JOB_PAGE_WIDTH, SEEKER_GUTTER)}>
      {/* Back and the job's actions, held at the top while the description
          scrolls under them (./action-bar). */}
      <JobActionBar>
        <JobViewActions view={view} job={job} />
      </JobActionBar>
      {/* One white panel: the header, then the tabs on a rule, then the
          open tab's pane (./job-view.tsx, JobPanel). */}
      <div className={JOB_COLUMN}>
        <JobPanel
          header={
            <JobViewHeader
              job={job}
              actions={
                <JobCardActions
                  view={view}
                  job={job}
                  notInterested
                  admin={account?.is_admin === true}
                />
              }
              titleAs={listed ? "h2" : "h1"}
              match={view.match}
              companyKey={view.company?.key}
            />
          }
          tabs={shown.length > 1 ? <JobTabs shown={shown} /> : undefined}
        >
          <JobTabPanes
            overview={<JobViewBody view={view} job={job} />}
            ats={view.applied && <AtsScorePanel jobPostingId={job.id} />}
            connections={
              withConnections && (
                <ConnectionsSection
                  target={{ jobId: job.id }}
                  connections={view.connections}
                  canDraft={view.applied != null}
                  heading="h2"
                  className=""
                />
              )
            }
            company={
              hasCompany && <CompanyTab name={job.company} company={view.company} about={about} />
            }
          />
        </JobPanel>
        <Suspense>
          <SimilarJobs jobId={job.id} />
        </Suspense>
      </div>
    </div>
  );
}
