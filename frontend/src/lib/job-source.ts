const SITES: Record<string, string> = {
  "greenhouse.io": "Greenhouse",
  "lever.co": "Lever",
  "ashbyhq.com": "Ashby",
  "myworkdayjobs.com": "Workday",
  "myworkdaysite.com": "Workday",
  "workable.com": "Workable",
  "smartrecruiters.com": "SmartRecruiters",
  "rippling.com": "Rippling",
  "oraclecloud.com": "Oracle",
  "icims.com": "iCIMS",
  "bamboohr.com": "BambooHR",
  "eightfold.ai": "Eightfold",
  "successfactors.com": "SuccessFactors",
  "successfactors.eu": "SuccessFactors",
  "jobs2web.com": "SuccessFactors",
  "jobvite.com": "Jobvite",
  "applytojob.com": "JazzHR",
  "recruitee.com": "Recruitee",
  "pinpointhq.com": "Pinpoint",
  "lifeattiktok.com": "TikTok",
  "jobright.ai": "Jobright",
};

export function jobSource(applyUrl: string): string | null {
  if (!URL.canParse(applyUrl)) return null;
  const host = new URL(applyUrl).hostname.toLowerCase();
  const site = Object.keys(SITES).find((s) => host === s || host.endsWith(`.${s}`));
  return site ? SITES[site] : "Company Site";
}
