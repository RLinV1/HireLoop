"use server";

import { cookies } from "next/headers";

import { getApplicantSession } from "@/lib/session";

import { PROFILE_REMINDER_COOKIE } from "./unfinished";

const DAY = 60 * 60 * 24;

export async function hideProfileReminder(until: "later" | "never"): Promise<void> {
  const { id } = await getApplicantSession();
  (await cookies()).set(PROFILE_REMINDER_COOKIE, id, {
    path: "/",
    maxAge: until === "never" ? 400 * DAY : 3 * DAY,
    sameSite: "lax",
    httpOnly: true,
  });
}
