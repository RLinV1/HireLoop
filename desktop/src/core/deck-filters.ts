// The Jobs page's filter row as the Swipe deck takes it: Location and Role
// (codes and slugs from GET /jobs/locations and GET /jobs/facets),
// Workplace, Job Type, Experience, the Salary presets, Start Date seasons
// (GET /jobs/facets' start_term) and Sponsors Visas (frontend
// jobs/filter-query.ts, the API's read_filters in backend/app/routers/jobs.py).
// The matches route takes the same query parameters as GET /jobs; within a
// group any choice matches, groups combine. Kept in step with the Android
// app's DeckFilters.kt.
//
// The Jobs page's Auto Apply Supported isn't here: the matches route only
// deals postings auto apply can fill, so the deck is always that.

/** A minimum pay: `min` dollars per hour or year, as the Jobs page's Salary presets. */
export interface Pay {
  min: number;
  per: "hour" | "year";
}

export interface DeckFilters {
  /** Place codes, "US" or "US-CA" (the API's PlaceCode). */
  places: string[];
  /** job_roles slugs, "software_engineer" (the API's RoleSlug). */
  roles: string[];
  workStyles: string[];
  jobTypes: string[];
  experience: string[];
  pay: Pay | null;
  /** Season keys, "summer-2027" or a bare year (the API's SeasonKey). */
  startTerms: string[];
  visa: boolean;
}

export const NO_FILTERS: DeckFilters = {
  places: [],
  roles: [],
  workStyles: [],
  jobTypes: [],
  experience: [],
  pay: null,
  startTerms: [],
  visa: false,
};

export const WORKPLACE_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ["remote", "Remote"],
  ["hybrid", "Hybrid"],
  ["onsite", "On-Site"],
];

export const JOB_TYPE_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ["internship", "Internship"],
  ["full_time", "Full-Time"],
  ["part_time", "Part-Time"],
  ["contract", "Contract"],
];

export const EXPERIENCE_OPTIONS: ReadonlyArray<readonly [string, string]> = [
  ["new_grad", "Entry Level / New Grad"],
  ["experienced", "Experienced"],
];

export const PAY_UNITS: ReadonlyArray<readonly [Pay["per"], string]> = [
  ["hour", "Hourly"],
  ["year", "Yearly"],
];

/** The Jobs page's Salary presets (filter-query.ts PAY_OPTIONS). */
export const PAY_OPTIONS: Readonly<Record<Pay["per"], readonly number[]>> = {
  hour: [25, 35, 45, 60],
  year: [80_000, 100_000, 120_000, 150_000],
};

/** How each job type is usually paid (filter-query.ts PAID_BY). */
const PAID_BY: Readonly<Record<string, ReadonlyArray<Pay["per"]>>> = {
  internship: ["hour"],
  part_time: ["hour"],
  contract: ["hour", "year"],
  full_time: ["year"],
};

/** The API's own limits (routers/jobs.py read_filters): more is a 422. */
export const MAX_PLACES = 60;
export const MAX_ROLES = 60;
export const MAX_SEASONS = 12;
export const MAX_PAY = 10_000_000;

const PLACE = /^[A-Z]{2}(-[A-Z0-9]{1,3})?$/;
const ROLE = /^[a-z][a-z0-9_]{0,63}$/;
const SEASON = /^((winter|spring|summer|fall)-)?20[0-9]{2}$/;

export const isPlace = (v: unknown): v is string => typeof v === "string" && PLACE.test(v);
export const isRole = (v: unknown): v is string => typeof v === "string" && ROLE.test(v);
export const isSeason = (v: unknown): v is string => typeof v === "string" && SEASON.test(v);

/** The pay units Salary offers for these job types: both when none is picked, hourly first. */
export function payUnits(jobTypes: readonly string[]): Array<Pay["per"]> {
  if (jobTypes.length === 0) return ["hour", "year"];
  const paid = new Set(jobTypes.flatMap((t) => PAID_BY[t] ?? []));
  const units = (["hour", "year"] as const).filter((u) => paid.has(u));
  return units.length ? units : ["hour", "year"];
}

/** New job types, dropping a pay whose unit none of them is paid in, as the Jobs page greys that unit out. */
export function withJobTypes(f: DeckFilters, jobTypes: string[]): DeckFilters {
  return { ...f, jobTypes, pay: f.pay && payUnits(jobTypes).includes(f.pay.per) ? f.pay : null };
}

/** "$25+/hr", "$100k+/yr", as the Jobs page's presets read. */
export function payLabel(pay: Pay): string {
  const amount = pay.min >= 1000 && pay.min % 1000 === 0 ? `${pay.min / 1000}k` : pay.min.toLocaleString("en-US");
  return `$${amount}+/${pay.per === "hour" ? "hr" : "yr"}`;
}

/** A Start Date season's words: "summer-2027" is "Summer 2027", a bare year says its season isn't stated. */
export function seasonLabel(key: string): string {
  const i = key.indexOf("-");
  if (i < 0) return `${key} (Season Not Stated)`;
  return `${key[0].toUpperCase()}${key.slice(1, i)} ${key.slice(i + 1)}`;
}

/** Anything saved or sent that isn't one of the options, or past the API's limits, is dropped. */
export function cleanFilters(raw: unknown): DeckFilters {
  const v = (typeof raw === "object" && raw !== null ? raw : {}) as Record<string, unknown>;
  const pick = (value: unknown, options: ReadonlyArray<readonly [string, string]>) =>
    Array.isArray(value) ? options.map(([key]) => key).filter((key) => value.includes(key)) : [];
  const matching = (value: unknown, ok: (x: unknown) => x is string, max: number) =>
    Array.isArray(value) ? [...new Set(value.filter(ok))].sort().slice(0, max) : [];
  return {
    places: matching(v.places, isPlace, MAX_PLACES),
    roles: matching(v.roles, isRole, MAX_ROLES),
    workStyles: pick(v.workStyles, WORKPLACE_OPTIONS),
    jobTypes: pick(v.jobTypes, JOB_TYPE_OPTIONS),
    experience: pick(v.experience, EXPERIENCE_OPTIONS),
    pay: cleanPay(v.pay),
    startTerms: matching(v.startTerms, isSeason, MAX_SEASONS),
    visa: v.visa === true,
  };
}

function cleanPay(raw: unknown): Pay | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { min, per } = raw as Record<string, unknown>;
  if (typeof min !== "number" || !Number.isInteger(min) || min <= 0 || min > MAX_PAY) return null;
  if (per !== "hour" && per !== "year") return null;
  return { min, per };
}

/** The query parameters, in the options' order, repeated for several: work_style=remote&work_style=hybrid. */
export function filterQuery(f: DeckFilters): Array<[string, string]> {
  const pairs = (key: string, values: readonly string[]) => values.map((v): [string, string] => [key, v]);
  return [
    ...pairs("location", [...f.places].sort()),
    ...pairs("role", [...f.roles].sort()),
    ...pairs("work_style", f.workStyles),
    ...pairs("job_type", f.jobTypes),
    ...pairs("experience", f.experience),
    ...(f.pay ? [["min_pay", String(f.pay.min)] as [string, string], ["pay_per", f.pay.per] as [string, string]] : []),
    ...pairs("start_term", [...f.startTerms].sort()),
    ...(f.visa ? [["visa", "sponsors"] as [string, string]] : []),
  ];
}

/** How many filters are on, for the Filters button. */
export function filterCount(f: DeckFilters): number {
  return (
    f.places.length +
    f.roles.length +
    f.workStyles.length +
    f.jobTypes.length +
    f.experience.length +
    (f.pay ? 1 : 0) +
    f.startTerms.length +
    (f.visa ? 1 : 0)
  );
}

/** One place, role or season the server lists, and how many jobs it holds. */
export interface FilterOption {
  value: string;
  label: string;
  jobs: number;
}

/** What the Filters panel offers past the fixed groups, from the user's server. */
export interface FilterOptions {
  places: FilterOption[];
  roles: FilterOption[];
  seasons: FilterOption[];
}

/** The chips shown before "Show all": the busiest, by job count. */
export const SHORT_LIST = 12;

/** Places by job count, a state as "California, US" so two countries' states can't be confused. */
export function placeChoices(options: ReadonlyArray<{ code: string; label: string; jobs?: number }>): FilterOption[] {
  return [...options]
    .filter((o) => isPlace(o.code) && typeof o.label === "string")
    .sort((a, b) => (b.jobs ?? 0) - (a.jobs ?? 0))
    .map((o) => ({
      value: o.code,
      label: o.code.includes("-") ? `${o.label}, ${o.code.split("-")[0]}` : o.label,
      jobs: o.jobs ?? 0,
    }));
}

/** Roles by job count. */
export function roleChoices(options: ReadonlyArray<{ value: string; label: string; jobs?: number }>): FilterOption[] {
  return [...options]
    .filter((o) => isRole(o.value) && typeof o.label === "string")
    .sort((a, b) => (b.jobs ?? 0) - (a.jobs ?? 0))
    .map((o) => ({ value: o.value, label: o.label, jobs: o.jobs ?? 0 }));
}

/** Seasons in the server's calendar order, each in words. */
export function seasonChoices(options: ReadonlyArray<{ value: string; jobs?: number }>): FilterOption[] {
  return options
    .filter((o) => isSeason(o.value))
    .map((o) => ({ value: o.value, label: seasonLabel(o.value), jobs: o.jobs ?? 0 }));
}

/**
 * The chips to show: the first `limit` options (all with null), then any
 * picked one past them, then any picked one the server no longer lists
 * (named by its code), so a choice that is on is always on screen to turn off.
 */
export function shownChoices(
  options: readonly FilterOption[],
  picked: readonly string[],
  limit: number | null,
): FilterOption[] {
  const head = limit === null ? [...options] : options.slice(0, limit);
  const later = options.slice(head.length).filter((o) => picked.includes(o.value));
  const listed = new Set(options.map((o) => o.value));
  const gone = [...picked]
    .filter((p) => !listed.has(p))
    .sort()
    .map((p) => ({ value: p, label: p, jobs: 0 }));
  return [...head, ...later, ...gone];
}
