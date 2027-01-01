import type { CalendarStatus } from "@/lib/calendar-actions";

export function calendarReady(
  status: Pick<CalendarStatus, "connected" | "needs_sign_in">,
): boolean {
  return status.connected && !status.needs_sign_in;
}
