import type { Metadata } from "next";
import Link from "next/link";

import { CompanyLogo } from "@/components/company-logo";
import { CompanyIcon } from "@/components/icons";
import { ButtonLink, buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import { LoadFailed } from "@/components/ui/load-failed";
import { PAGE_SEARCH, SearchField } from "@/components/ui/search-field";
import { cn } from "@/lib/cn";
import {
  COMPANY_SORTS,
  companiesHref,
  companyHref,
  openJobs,
  readCompaniesQuery,
} from "@/lib/companies";
import { getCompanies } from "@/lib/company-queries";
import { jobLogo } from "@/lib/job-logo";

import { SEEKER_GUTTER } from "../gutter";

export const metadata: Metadata = {
  title: "Companies",
  description: "Companies with open jobs.",
};

export default async function CompaniesPage({ searchParams }: PageProps<"/companies">) {
  const query = readCompaniesQuery(await searchParams);
  const data = await getCompanies(query);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.page_size)) : 1;

  return (
    <div className={cn("max-w-feed mx-auto w-full flex-1 py-6", SEEKER_GUTTER)}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <form action="/companies" role="search" className={PAGE_SEARCH}>
          {query.sort !== "jobs" && <input type="hidden" name="sort" value={query.sort} />}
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
        <nav aria-label="Sort Companies" className="flex flex-wrap gap-2">
          {COMPANY_SORTS.map((option) => (
            <Link
              key={option.value}
              href={companiesHref({ q: query.q, sort: option.value, page: 1 })}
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
          title={query.q || query.page > 1 ? "No Companies Found" : "No Companies Yet"}
          className="mt-4"
          action={
            query.q || query.page > 1 ? (
              <ButtonLink href="/companies" variant="secondary" size="sm">
                Show All Companies
              </ButtonLink>
            ) : undefined
          }
        >
          {query.q || query.page > 1
            ? "Try part of a company's name, or show every company with open jobs."
            : "Companies show here once job postings have been collected."}
        </EmptyState>
      ) : (
        <>
          <p className="text-body text-ink-meta mt-4">
            {data.total.toLocaleString("en-US")} {data.total === 1 ? "company" : "companies"} with
            open jobs
          </p>
          <ul className="mt-3 grid gap-3 @xl/main:grid-cols-2 @4xl/main:grid-cols-3">
            {data.companies.map((company) => (
              <li key={company.key}>
                <Link
                  href={companyHref(company.key)}
                  prefetch={false}
                  className="focus-visible:ring-brand-ring group rounded-card block h-full focus-visible:ring-2 focus-visible:outline-none"
                >
                  <Card elevated={false} className="flex h-full items-center gap-3">
                    <CompanyLogo
                      name={company.name}
                      src={jobLogo(company)}
                      className="text-label rounded-control size-10"
                    />
                    <span className="min-w-0">
                      <span className="text-subtitle text-ink group-hover:text-brand block truncate">
                        {company.name}
                      </span>
                      <span className="text-body text-ink-meta block">
                        {openJobs(company.open_jobs)}
                      </span>
                    </span>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}

      {data != null && pages > 1 && (
        <nav aria-label="Pages" className="mt-4 flex items-center justify-center gap-3">
          {query.page > 1 && (
            <ButtonLink
              href={companiesHref({ ...query, page: Math.min(query.page - 1, pages) })}
              variant="secondary"
              size="sm"
            >
              Previous
            </ButtonLink>
          )}
          <span className="text-body text-ink-meta">
            Page {query.page.toLocaleString("en-US")} of {pages.toLocaleString("en-US")}
          </span>
          {query.page < pages && (
            <ButtonLink
              href={companiesHref({ ...query, page: query.page + 1 })}
              variant="secondary"
              size="sm"
            >
              Next
            </ButtonLink>
          )}
        </nav>
      )}
    </div>
  );
}
