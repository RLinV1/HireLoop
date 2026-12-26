import { siteLabel } from "../../../../lib/job-source.ts";
import {
  formatExperienceLevel,
  formatJobType,
  formatMinYears,
  formatPlaces,
  formatPostedShort,
  formatSalary,
  formatWorkStyle,
} from "../../jobs/format.ts";
import type { JobListing } from "../../jobs/listings.ts";

export type Way = "right" | "left";

export const THROW = 120;

export function throwWay(dragged: number): Way | null {
  if (dragged > THROW) return "right";
  if (dragged < -THROW) return "left";
  return null;
}

type SwipeKey = Pick<
  KeyboardEvent,
  "key" | "repeat" | "altKey" | "ctrlKey" | "metaKey" | "shiftKey"
>;

export function keyWay(event: SwipeKey): Way | null {
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return null;
  if (event.key === "ArrowRight") return "right";
  if (event.key === "ArrowLeft") return "left";
  return null;
}

export type FactKind =
  "place" | "style" | "type" | "start" | "years" | "level" | "visa" | "posted" | "site";

const VISA = {
  sponsors: "Sponsors Visas",
  no_sponsorship: "No Visa Sponsorship",
  citizens_only: "US Citizens Only",
};

export function cardFacts(job: JobListing): { kind: FactKind; label: string }[] {
  const place = formatPlaces(job.location_label ?? job.location);
  const style = job.work_style ? formatWorkStyle(job.work_style) : null;
  const intern = job.job_type === "internship";
  const facts: [FactKind, string | null | false][] = [
    ["place", place],
    ["style", style !== place && style],
    ["type", job.job_type && formatJobType(job.job_type)],
    ["start", intern && !!job.start_term && `Start in ${job.start_term}`],
    ["years", !intern && !!job.min_years_experience && formatMinYears(job.min_years_experience)],
    ["level", job.experience_level && formatExperienceLevel(job.experience_level)],
    ["visa", job.sponsorship && VISA[job.sponsorship]],
    ["posted", job.posted_at && `Posted ${formatPostedShort(job.posted_at)}`],
    ["site", siteLabel(job)],
  ];
  return facts.flatMap(([kind, label]) => (label ? [{ kind, label }] : []));
}

export function cardPay(job: JobListing): string | null {
  if (!job.salary_currency || !job.salary_period) return null;
  return formatSalary({
    salary: job.salary ?? undefined,
    salaryMin: job.salary_min ?? undefined,
    salaryMax: job.salary_max ?? undefined,
    salaryCurrency: job.salary_currency,
    salaryPeriod: job.salary_period,
  });
}
