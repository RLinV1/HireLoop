import { filterOptions } from "./contract-options.ts";

export const SOURCE_OPTIONS: { value: string; label: string }[] = [
  { value: "boards", label: "Company Job Boards" },
  { value: "simplify", label: "Simplify" },
  { value: "speedyapply", label: "SpeedyApply" },
  { value: "coawp", label: "coawp" },
  { value: "careerkernel", label: "CareerKernel" },
  { value: "jobright", label: "Jobright" },
  { value: "usajobs", label: "USAJOBS" },
];

export const SITE_OPTIONS = filterOptions<string>("job_site");

const LABELS = new Map([...SITE_OPTIONS, ...SOURCE_OPTIONS].map((o) => [o.value, o.label]));

export function listName(source: string): string {
  return LABELS.get(source) ?? source;
}

const CREDITED: Record<string, string> = {
  coawp: "https://coawp.com",
  careerkernel: "https://careerkernel.io",
};

export function creditLink(source: string): string | null {
  return CREDITED[source] ?? null;
}

export function orderSources(sources: string[]): string[] {
  return SOURCE_OPTIONS.map((o) => o.value).filter((v) => sources.includes(v));
}

export function toggleSource(hidden: string[], source: string): string[] {
  return orderSources(
    hidden.includes(source) ? hidden.filter((s) => s !== source) : [...hidden, source],
  );
}

export function hiddenSourcesError(hidden: string[]): string | null {
  return SOURCE_OPTIONS.every((o) => hidden.includes(o.value))
    ? "Keep at least one job source on."
    : null;
}

export function siteLabel(job: {
  apply_url: string;
  site?: string | null;
  source?: string | null;
}): string | null {
  const site = LABELS.get(job.site ?? "");
  if (!site || !URL.canParse(job.apply_url)) return null;
  const source = job.source ? LABELS.get(job.source) : "Company Job Board";
  return !source || source === site ? site : `${source} · ${site}`;
}
