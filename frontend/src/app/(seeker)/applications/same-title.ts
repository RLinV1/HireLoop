import type { Application } from "../tracker";

export type Titled = Pick<Application, "id" | "role" | "company" | "location" | "open"> & {
  postedAt: string | null;
  applyUrl: string;
};

const UUID = /\b([0-9a-f]{8})-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/i;
const NUMBER = /(?<![a-z0-9])(?:[a-z]{1,3}-?)?\d{5,}(?![a-z0-9])/gi;
const DAY = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

export function jobNumber(link: string): string | null {
  if (!URL.canParse(link)) return null;
  const { pathname, search } = new URL(link);
  const path = pathname + search;
  return UUID.exec(path)?.[1] ?? path.match(NUMBER)?.at(-1) ?? null;
}

const idOf = (job: Titled) => {
  const number = jobNumber(job.applyUrl);
  return number && `ID ${number}`;
};

const FACTS: ((job: Titled) => string | null)[] = [
  (job) => job.location ?? null,
  (job) => (job.postedAt ? `Posted ${DAY.format(new Date(job.postedAt))}` : null),
  (job) => (job.open === false ? "Posting Closed" : null),
  idOf,
];

const words = (text: string) => text.trim().replace(/\s+/g, " ").toLowerCase();

export function whatDiffers(jobs: Titled[]): Map<string, string> {
  const groups = new Map<string, Titled[]>();
  for (const job of jobs) {
    const key = `${words(job.company)}\n${words(job.role)}`;
    groups.set(key, [...(groups.get(key) ?? []), job]);
  }
  const apart = new Map<string, string>();
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const said = group.map((): (string | null)[] => []);
    for (const fact of FACTS) {
      if (new Set(said.map((facts) => facts.join("\n"))).size === group.length) break;
      const values = group.map(fact);
      if (new Set(values).size > 1) values.forEach((value, at) => said[at].push(value));
    }
    group.forEach((job, at) => {
      const line = said[at].filter(Boolean).join(" · ") || idOf(job);
      if (line) apart.set(job.id, line);
    });
  }
  return apart;
}
