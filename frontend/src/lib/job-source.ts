export const SITE_OPTIONS: { value: string; label: string }[] = [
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
  { value: "simplify", label: "Simplify" },
  { value: "jobright", label: "Jobright" },
  { value: "company", label: "Company Site" },
];

const LABELS = new Map(SITE_OPTIONS.map((o) => [o.value, o.label]));

export function orderSites(sites: string[]): string[] {
  return SITE_OPTIONS.map((o) => o.value).filter((v) => sites.includes(v));
}

export function toggleSite(hidden: string[], site: string): string[] {
  return orderSites(
    hidden.includes(site) ? hidden.filter((s) => s !== site) : [...hidden, site],
  );
}

export function hiddenSitesError(hidden: string[]): string | null {
  const shown = SITE_OPTIONS.filter((o) => !hidden.includes(o.value));
  if (shown.length === 0) return "Keep at least one job site ticked.";
  if (shown.length === 1 && shown[0].value === "simplify") {
    return "Keep at least one site besides Simplify ticked.";
  }
  return null;
}

export function siteLabel(job: {
  apply_url: string;
  site?: string | null;
  source?: string | null;
}): string | null {
  const name = LABELS.get(job.site ?? "");
  if (!name || !URL.canParse(job.apply_url)) return null;
  const list = job.source && job.source !== job.site ? LABELS.get(job.source) : undefined;
  return list ? `${name} · via ${list}` : name;
}
