import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { CompanyLogo } from "@/components/company-logo";
import { FollowButton } from "@/components/follow-button";
import { CompanyIcon } from "@/components/icons";
import Link from "@/components/intent-link";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadFailed } from "@/components/ui/load-failed";
import { PAGE_SEARCH, SearchField } from "@/components/ui/search-field";
import { PageLinks } from "@/components/page-links";
import { cn } from "@/lib/cn";
import {
  COMPANY_SORTS,
  companiesHref,
  companyHref,
  openJobs,
  readCompaniesQuery,
} from "@/lib/companies";
import { getFollowedCompanies } from "@/lib/company-actions";
import { getCompanies } from "@/lib/company-queries";
import { jobLogo } from "@/lib/job-logo";

import { SEEKER_GUTTER } from "../gutter";
import { JobsTabs } from "../jobs/jobs-tabs";
import { isApplicant } from "../jobs/listings";

export const metadata: Metadata = {
  title: "Companies",
  description: "Companies with open jobs.",
};

export default async function CompaniesPage({ searchParams }: PageProps<"/companies">) {
  const asked = readCompaniesQuery(await searchParams);
  const applicant = await isApplicant();
  const query = { ...asked, followed: asked.followed && applicant };
  const [data, followed] = await Promise.all([
    getCompanies(query),
    applicant ? getFollowedCompanies() : ([] as string[]),
  ]);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;
  if (data && query.page > pages) redirect(companiesHref({ ...query, page: pages }));

  return (
    <div className={cn("max-w-feed mx-auto w-full flex-1 py-6", SEEKER_GUTTER)}>
      <JobsTabs view="companies" className="mb-4" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form action="/companies" role="search" className={PAGE_SEARCH}>
          {query.sort !== "jobs" && <input type="hidden" name="sort" value={query.sort} />}
          {query.followed && <input type="hidden" name="followed" value="1" />}
          <SearchField
            key={query.q}
            id="company-search"
            label="Search Companies"
            name="q"
            maxLength={100}
            placeholder="Search companies"
            defaultValue={query.q}
          />
        </form>
        {applicant && (
          <Link
            href={companiesHref({ ...query, followed: !query.followed, page: 1 })}
            aria-current={query.followed ? "true" : undefined}
            className={buttonClasses({
              variant: query.followed ? "default" : "secondary",
              size: "sm",
            })}
          >
            Followed
          </Link>
        )}
        <nav aria-label="Sort Companies" className="flex flex-wrap gap-2">
          {COMPANY_SORTS.map((option) => (
            <Link
              key={option.value}
              href={companiesHref({ ...query, sort: option.value, page: 1 })}
              aria-current={option.value === query.sort ? "page" : undefined}
              className={buttonClasses({
                variant: option.value === query.sort ? "default" : "secondary",
                size: "sm",
              })}
            >
              {option.label}
            </Link>
          ))}
        </nav>
      </div>

      {data == null ? (
        <LoadFailed title="Companies Aren't Loading Right Now" className="mt-4">
          We couldn&apos;t reach the company list. Try again in a few minutes.
        </LoadFailed>
      ) : data.companies.length === 0 ? (
        <EmptyState
          Icon={CompanyIcon}
          title={
            query.q
              ? "No Companies Found"
              : query.followed
                ? "No Followed Companies"
                : "No Companies Yet"
          }
          className="mt-4"
          action={
            query.q || query.followed ? (
              <ButtonLink href="/companies" variant="secondary" size="sm">
                Show All Companies
              </ButtonLink>
            ) : undefined
          }
        >
          {query.followed
            ? "Companies you follow show here while they have open jobs."
            : query.q
              ? "Try part of a company's name, or show every company with open jobs."
              : "Companies show here once job postings have been collected."}
        </EmptyState>
      ) : (
        <>
          <p className="text-body text-ink-meta mt-4">
            {data.total.toLocaleString("en-US")} {data.total === 1 ? "company" : "companies"} with
            open jobs
          </p>
          <ul className="mt-3 grid grid-cols-1 gap-3 @xl/main:grid-cols-2 @4xl/main:grid-cols-3">
            {data.companies.map((company) => (
              <li key={company.key}>
                <Card elevated={false} className="group relative flex h-full items-center gap-3">
                  <CompanyLogo
                    name={company.name}
                    src={jobLogo(company)}
                    className="text-label rounded-control size-10"
                  />
                  <span className="min-w-0 flex-1">
                    <Link
                      href={companyHref(company.key)}
                      className="after:rounded-card focus-visible:after:ring-brand-ring text-subtitle text-ink group-hover:text-brand block truncate after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:ring-2"
                    >
                      {company.name}
                    </Link>
                    <span className="text-body text-ink-meta block">
                      {openJobs(company.open_jobs)}
                    </span>
                  </span>
                  {applicant && (
                    <FollowButton
                      key={company.key}
                      companyKey={company.key}
                      name={company.name}
                      initial={followed.includes(company.key)}
                      className="relative z-10"
                    />
                  )}
                </Card>
              </li>
            ))}
          </ul>
        </>
      )}

      {data != null && pages > 1 && (
        <PageLinks
          page={query.page}
          pages={pages}
          href={(page) => companiesHref({ ...query, page })}
        />
      )}
    </div>
  );
}
