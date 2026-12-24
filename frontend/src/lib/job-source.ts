export const SOURCE_OPTIONS: { value: string; label: string }[] = [
  { value: "boards", label: "Company Job Boards" },
  { value: "simplify", label: "Simplify" },
  { value: "jobright", label: "Jobright" },
];

export const SITE_OPTIONS: { value: string; label: string }[] = [
  { value: "simplify", label: "Simplify" },
  { value: "jobright", label: "Jobright" },
  { value: "ashby", label: "Ashby" },
  { value: "bamboohr", label: "BambooHR" },
  { value: "dayforce", label: "Dayforce" },
  { value: "eightfold", label: "Eightfold" },
  { value: "greenhouse", label: "Greenhouse" },
  { value: "icims", label: "iCIMS" },
  { value: "jazzhr", label: "JazzHR" },
  { value: "jobvite", label: "Jobvite" },
  { value: "lever", label: "Lever" },
  { value: "oracle", label: "Oracle" },
  { value: "paylocity", label: "Paylocity" },
  { value: "pinpoint", label: "Pinpoint" },
  { value: "recruitee", label: "Recruitee" },
  { value: "rippling", label: "Rippling" },
  { value: "smartrecruiters", label: "SmartRecruiters" },
  { value: "successfactors", label: "SuccessFactors" },
  { value: "tiktok", label: "TikTok" },
  { value: "ukg", label: "UKG" },
  { value: "workable", label: "Workable" },
  { value: "workday", label: "Workday" },
  { value: "company", label: "Company Site" },
];

const LABELS = new Map([...SITE_OPTIONS, ...SOURCE_OPTIONS].map((o) => [o.value, o.label]));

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
