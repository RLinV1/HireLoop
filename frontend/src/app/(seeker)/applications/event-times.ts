import { addMinutes, format, parse } from "date-fns";

/**
 * Create Event's times (./create-event.tsx), as pure helpers so they can be
 * tested: the quarter hours a start or an end can take, the End list, and
 * the end a start gets.
 */

/** The times a start or an end can take: every quarter hour, as Google
 *  Calendar offers, "HH:mm". */
export const QUARTERS = Array.from({ length: 96 }, (_, i) =>
  format(addMinutes(new Date(2026, 0, 1), i * 15), "HH:mm"),
);
/** A new event's start, and its length until the student picks an end. */
export const DEFAULT_START = "09:00";
const DEFAULT_MINUTES = 60;
/** The day's last quarter hour, 23:45, in minutes from midnight. */
const LAST_QUARTER = 23 * 60 + 45;

/** "14:30" as "2:30 PM". */
export function clock(time: string) {
  return format(parse(time, "HH:mm", new Date(2026, 0, 1)), "h:mm a");
}

/** Minutes from midnight of "HH:mm". */
export function minutesOf(time: string) {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
}

/** A length as the End list names it: "30 min", "1 hr", "1.5 hrs". */
function length(minutes: number) {
  if (minutes < 60) return `${minutes} min`;
  const hours = minutes / 60;
  return `${hours} ${hours === 1 ? "hr" : "hrs"}`;
}

/** The End list: each quarter hour after the start, with its length. */
export function endOptions(startTime: string) {
  const from = minutesOf(startTime);
  return QUARTERS.filter((time) => minutesOf(time) > from).map((time) => ({
    value: time,
    label: `${clock(time)} (${length(minutesOf(time) - from)})`,
  }));
}

/** The end a start gets: an hour on, or the day's last quarter. None ("")
 *  for a start with no later quarter (23:45): the event then has no end,
 *  since an end equal to its start is refused by the API (`ends_at <= at`,
 *  backend/app/schemas/tracker.py). It used to get 23:45 itself, and Create
 *  Event failed with the API's error. */
export function endFor(startTime: string) {
  const from = minutesOf(startTime);
  const end = Math.min(from + DEFAULT_MINUTES, LAST_QUARTER);
  if (end <= from) return "";
  return QUARTERS.find((time) => minutesOf(time) === end) ?? "";
}

/** The end to send: `endTime` while it is after the start, else null (no
 *  end), so the form never sends an end the API refuses. */
export function endsAtTime(startTime: string, endTime: string): string | null {
  return endTime && minutesOf(endTime) > minutesOf(startTime) ? endTime : null;
}
