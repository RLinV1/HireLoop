import { isUpcoming, sortKey, type Application } from "../tracker.ts";

export type Offer = {
  base_pay?: number | null;
  pay_per?: "year" | "hour";
  bonus?: number | null;
  location?: string | null;
  start_on?: string | null;
  answer_by?: string | null;
  notes?: string | null;
};

export function offersOf(apps: Application[]): Application[] {
  const day = (app: Application) =>
    app.offer?.answer_by ? sortKey(app.offer.answer_by) : Infinity;
  return apps
    .filter((app) => app.stage === "offer")
    .sort((a, b) => (day(a) === day(b) ? 0 : day(a) - day(b)));
}

export function nextAnswer(
  apps: Application[],
  now: Date,
): { app: Application; by: string } | null {
  for (const app of offersOf(apps)) {
    const by = app.offer?.answer_by;
    if (by && isUpcoming(by, now)) return { app, by };
  }
  return null;
}
