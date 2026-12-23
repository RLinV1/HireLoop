// How a job card says its facts, one short line each (the same wording as
// the Android app's JobFormat).

import { place, type JobCard } from "./models.ts";

const WORK_STYLE: Record<string, string> = {
  remote: "Remote",
  hybrid: "Hybrid",
  on_site: "On site",
  onsite: "On site",
};
const JOB_TYPE: Record<string, string> = {
  internship: "Internship",
  full_time: "Full time",
  part_time: "Part time",
  contract: "Contract",
  temporary: "Temporary",
};
const PERIOD: Record<string, string> = { year: "year", month: "month", week: "week", hour: "hour", day: "day" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Place and work style, the job type and start, the pay, when it was posted. Empty facts are left out. */
export function jobFacts(card: JobCard, today: Date = new Date()): string[] {
  const line = (parts: Array<string | null | undefined>) => parts.filter((p): p is string => !!p).join(" · ");
  return [
    line([place(card), card.work_style ? (WORK_STYLE[card.work_style] ?? card.work_style) : null]),
    line([card.job_type ? (JOB_TYPE[card.job_type] ?? card.job_type) : null, card.start_term]),
    pay(card),
    posted(card.posted_at, today),
  ].filter((f): f is string => !!f);
}

/** "$120k to $150k a year", "$45 an hour". Null when the posting names no pay. */
export function pay(card: JobCard): string | null {
  const low = num(card.salary_min) ?? num(card.salary);
  const maxValue = num(card.salary_max);
  const high = maxValue !== null && maxValue !== low ? maxValue : null;
  if (low === null && high === null) return null;
  const sign = !card.salary_currency || card.salary_currency === "USD" ? "$" : `${card.salary_currency} `;
  const money = (v: number) => {
    if (v >= 1000 && v % 1000 === 0) return `${sign}${Math.round(v / 1000)}k`;
    if (v >= 1000) return `${sign}${(v / 1000).toFixed(1)}k`;
    if (v % 1 === 0) return `${sign}${Math.round(v)}`;
    return `${sign}${v.toFixed(2)}`;
  };
  const amount = low !== null && high !== null ? `${money(low)} to ${money(high)}` : money((low ?? high) as number);
  const period = card.salary_period ? PERIOD[card.salary_period] : undefined;
  if (!period) return amount;
  return `${amount} ${period === "hour" ? "an" : "a"} ${period}`;
}

/** "Posted today", "Posted 3 days ago", else "Posted Dec 2". Days are counted where the user is. */
export function posted(iso: string | null | undefined, today: Date = new Date()): string | null {
  const day = localDay(iso);
  if (!day) return null;
  const days = dayNumber(today) - dayNumber(day);
  if (days <= 0) return "Posted today";
  if (days === 1) return "Posted yesterday";
  if (days < 7) return `Posted ${days} days ago`;
  return `Posted ${MONTHS[day.getMonth()]} ${day.getDate()}`;
}

/** An ISO time as a calendar day where the user is; a bare date stays that date. */
export function localDay(iso: string | null | undefined): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}/.test(iso)) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return null;
  const at = new Date(t);
  return new Date(at.getFullYear(), at.getMonth(), at.getDate());
}

/** Days since 1970 for the local calendar day of `d`. */
export function dayNumber(d: Date): number {
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
}

function num(v: unknown): number | null {
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

/** The letter a card's company tile shows when there is no logo: the company's first letter or digit. */
export function companyLetter(company: string): string {
  const m = /[\p{L}\p{N}]/u.exec(company);
  return m ? m[0].toLocaleUpperCase() : "?";
}
