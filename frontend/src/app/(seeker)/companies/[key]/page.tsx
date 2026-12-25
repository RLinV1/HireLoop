import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CompanyLogo } from "@/components/company-logo";
import { FollowButton } from "@/components/follow-button";
import { BriefcaseIcon, ExternalLinkIcon } from "@/components/icons";
import { BackLink } from "../../back-link";
import { ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadFailed } from "@/components/ui/load-failed";
import { SectionHeading } from "@/components/ui/section-heading";
import { cn } from "@/lib/cn";
import { companyHref, companyKey, companyQuery, openJobs, websiteOf } from "@/lib/companies";
import { getFollowedCompanies } from "@/lib/company-actions";
import { getHiddenCompanies } from "@/lib/hidden-company-actions";
import { getCompanyConnections, getDirectoryCompany } from "@/lib/company-queries";
import { hasConnections } from "@/lib/connections";
import { jobLogo } from "@/lib/job-logo";

import { getApplicationStages } from "../../auto-apply/applications";
import { SEEKER_GUTTER } from "../../gutter";
import { RememberFeed } from "../../jobs/[jobId]/page-actions";
import { ConnectionsSection } from "../../jobs/[jobId]/connections";
import { FeedList } from "../../jobs/feed-list";
import { FeedTransition, PendingFeed } from "../../jobs/feed-transition";
import { feedQuery, isFiltered, readFilters } from "../../jobs/filter-query";
import { JobFilters } from "../../jobs/filters";
import { HideCompanyButton } from "./hide-company-button";
import { HiddenSitesNote } from "../../jobs/hidden-sites-note";
import { ListingsError } from "../../jobs/listing-card";
import {
  drawnAt,
  getFeedPage,
  getJobFacets,
  getJobLocations,
  getTailoredJobIds,
  isApplicant,
} from "../../jobs/listings";

export async function generateMetadata({
  params,
}: PageProps<"/companies/[key]">): Promise<Metadata> {
  const key = companyKey((await params).key);
  const company = key ? await getDirectoryCompany(key) : "gone";
  return { title: company && company !== "gone" ? company.name : "Company" };
}

export default async function CompanyPage({ params, searchParams }: PageProps<"/companies/[key]">) {
  const key = companyKey((await params).key);
  if (!key) notFound();
  const filters = readFilters(await searchParams);
  const query = companyQuery(feedQuery(filters), key);
  const at = drawnAt();
  const [company, page, connections, stages, tailored, applicant] = await Promise.all([
    getDirectoryCompany(key),
    getFeedPage(query, 0),
    getCompanyConnections(key),
    getApplicationStages(),
    getTailoredJobIds(),
    isApplicant(),
  ]);
  if (company === "gone") notFound();
  const back = <BackLink parent={{ href: "/companies", name: "Companies" }} />;
  if (company == null) {
    return (
      <div className={cn("max-w-feed mx-auto w-full flex-1 py-6", SEEKER_GUTTER)}>
        {back}
        <LoadFailed title="This Company Isn't Loading Right Now" className="mt-4">
          We couldn&apos;t reach this company&apos;s jobs. Try again in a few minutes.
        </LoadFailed>
      </div>
    );
  }
  const website = websiteOf(company.company_domain);
  const jobs = page.jobs ?? [];
  const [followed, hiddenList] = applicant
    ? await Promise.all([getFollowedCompanies(), getHiddenCompanies()])
    : [[], null];
  const following = followed.includes(key);
  const hidden = hiddenList?.some((company) => company.company_key === key) ?? false;

  return (
    <div className={cn("max-w-feed mx-auto w-full flex-1 py-6", SEEKER_GUTTER)}>
      <RememberFeed />
      {back}
      <Card as="header" elevated={false} className="mt-3 flex flex-wrap items-center gap-4">
        <CompanyLogo
          name={company.name}
          src={jobLogo(company)}
          className="text-title rounded-control size-14"
        />
        <div className="min-w-0 flex-1">
          <h1 className="text-heading text-ink break-words">{company.name}</h1>
          <p className="text-body text-ink-meta flex flex-wrap items-center gap-x-3">
            <span>{openJobs(company.open_jobs)}</span>
            {website && (
              <a
                href={website}
                target="_blank"
                rel="noopener noreferrer"
                className="text-brand hover:text-brand-hover inline-flex items-center gap-1"
              >
                {company.company_domain}
                <ExternalLinkIcon className="size-4" />
                <span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
          </p>
          <HiddenSitesNote filters={filters} className="text-note text-ink-meta mt-1 block" />
          {hidden && (
            <p className="text-note text-ink-meta mt-1">
              You hid this company, so its jobs show only here.
            </p>
          )}
        </div>
        {applicant && (
          <div className="flex flex-wrap items-start gap-2">
            <HideCompanyButton companyKey={key} name={company.name} hidden={hidden} />
            <FollowButton key={key} companyKey={key} name={company.name} initial={following} />
          </div>
        )}
      </Card>

      {hasConnections(connections) && (
        <Card elevated={false} className="mt-4">
          <ConnectionsSection
            target={{ company: company.name }}
            connections={connections}
            canDraft={applicant}
            heading="h2"
            className=""
          />
        </Card>
      )}

      <section aria-labelledby="openings-title" className="mt-6">
        <SectionHeading id="openings-title">Open Jobs</SectionHeading>
        {applicant && (
          <p className="text-body text-ink-meta mt-1">
            Jobs you saved or applied to are on your Tracker, not in this list.
          </p>
        )}
        <FeedTransition>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <JobFilters locations={getJobLocations()} facets={getJobFacets()} filters={filters} />
          </div>
          <PendingFeed>
            {page.error != null ? (
              <ListingsError error={page.error} retryHref={companyHref(key)} />
            ) : jobs.length === 0 ? (
              <EmptyState
                Icon={BriefcaseIcon}
                title={isFiltered(filters) ? "No Jobs Match These Filters" : "No Jobs to Show"}
                className="mt-4"
                action={
                  isFiltered(filters) ? (
                    <ButtonLink href={companyHref(key)} variant="secondary" size="sm">
                      Clear Filters
                    </ButtonLink>
                  ) : undefined
                }
              >
                {isFiltered(filters)
                  ? "Loosen a filter to see more of this company's jobs."
                  : "No open jobs to show here right now."}
                <HiddenSitesNote filters={filters} className="mt-2 block" />
              </EmptyState>
            ) : (
              <FeedList
                key={query}
                initial={jobs}
                more={page.more}
                query={query}
                stages={stages}
                tailored={tailored}
                canMarkApplied={applicant}
                drawnAt={at}
              />
            )}
          </PendingFeed>
        </FeedTransition>
      </section>
    </div>
  );
}
