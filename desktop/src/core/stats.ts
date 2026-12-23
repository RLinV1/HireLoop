// The Statistics screen, worked out from the applications list (every
// stage). There is no stats route on the API; a new count belongs here, with
// a test.

import { dayNumber, localDay } from "./job-format.ts";
import { APPLIED_STAGES, Stages, type Application } from "./models.ts";

/** One week's applications, for the bar chart. `start` is that week's Monday, as YYYY-MM-DD. */
export interface WeekCount {
  start: string;
  applied: number;
}

export interface Stats {
  queued: number;
  needsYou: number;
  /**
   * Started at an employer's form, or saved: the web app's Tracker shows a
   * saved job as In Progress (frontend applications/tracker-stage.ts), so
   * this does too. Queued and Needs you stay apart, as on the Auto Apply page.
   */
  inProgress: number;
  applied: number;
  interviewing: number;
  offers: number;
  rejected: number;
  skipped: number;
  appliedLast7Days: number;
  /** Applications that heard back (an interview, an offer or a rejection), as a share of all applied. Null with none applied. */
  responseRate: number | null;
  /** Applications that reached an interview or an offer, as a share of all applied. */
  interviewRate: number | null;
  /** Oldest first, the current week last. */
  weeks: WeekCount[];
}

export function computeStats(applications: Application[], today: Date = new Date(), weekCount = 8): Stats {
  const by = new Map<string, number>();
  for (const a of applications) by.set(a.stage, (by.get(a.stage) ?? 0) + 1);
  const n = (stage: string) => by.get(stage) ?? 0;

  const appliedDays = applications
    .filter((a) => APPLIED_STAGES.has(a.stage))
    .map((a) => localDay(a.applied_at))
    .filter((d): d is Date => d !== null)
    .map(dayNumber);
  const applied = [...APPLIED_STAGES].reduce((sum, s) => sum + n(s), 0);
  const heard = n(Stages.INTERVIEWING) + n(Stages.OFFER) + n(Stages.REJECTED);

  const todayNumber = dayNumber(today);
  // getDay(): Sunday 0. Monday starts the week.
  const thisMonday = todayNumber - ((today.getDay() + 6) % 7);
  const weeks: WeekCount[] = [];
  for (let back = weekCount - 1; back >= 0; back--) {
    const start = thisMonday - back * 7;
    weeks.push({
      start: isoDay(start),
      applied: appliedDays.filter((d) => d >= start && d < start + 7).length,
    });
  }

  return {
    queued: n(Stages.QUEUED),
    needsYou: n(Stages.NEEDS_YOU),
    inProgress: n(Stages.IN_PROGRESS) + n(Stages.SAVED),
    applied,
    interviewing: n(Stages.INTERVIEWING),
    offers: n(Stages.OFFER),
    rejected: n(Stages.REJECTED),
    skipped: n(Stages.SKIPPED),
    appliedLast7Days: appliedDays.filter((d) => todayNumber - d >= 0 && todayNumber - d <= 6).length,
    responseRate: applied > 0 ? heard / applied : null,
    interviewRate: applied > 0 ? (n(Stages.INTERVIEWING) + n(Stages.OFFER)) / applied : null,
    weeks,
  };
}

/** "42%", or "None yet" for no value. */
export function percent(rate: number | null): string {
  return rate === null ? "None yet" : `${Math.round(rate * 100)}%`;
}

function isoDay(dayNum: number): string {
  return new Date(dayNum * 86_400_000).toISOString().slice(0, 10);
}
