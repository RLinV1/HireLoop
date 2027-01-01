"use server";

import { applicantCall } from "@/lib/applicant-call";

export type CalendarStatus = {
  available: boolean;
  connected: boolean;
  address: string | null;
  needs_sign_in: boolean;
  last_error: string | null;
};

export async function getCalendarStatus() {
  return applicantCall<CalendarStatus>("/calendar");
}

export async function startCalendarOAuth() {
  return applicantCall<{ url: string }>("/calendar/oauth/start");
}

export async function disconnectCalendar() {
  return applicantCall<{ calendar_removed: boolean }>("/calendar", { method: "DELETE" });
}
