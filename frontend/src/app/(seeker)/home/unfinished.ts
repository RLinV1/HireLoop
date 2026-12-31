import type { AutofillAnswers } from "@/lib/autofill-answers";
import type { ApplicantProfile } from "@/lib/profile-actions";

export const PROFILE_REMINDER_COOKIE = "hireloop-profile-reminder";

export type Missing = { label: string; href: string };

export const WORK_AUTHORIZATION = "/profile#section-work-authorization";

export function missingFromProfile(
  profile: Pick<
    ApplicantProfile,
    "phone_number" | "location" | "linkedin_url" | "github_url" | "portfolio_url"
  >,
  answers: Pick<AutofillAnswers, "work_authorized_us" | "needs_sponsorship"> | null,
): Missing[] {
  const missing: Missing[] = [];
  if (!profile.phone_number) missing.push({ label: "Phone Number", href: "/profile" });
  if (!profile.location) missing.push({ label: "Location", href: "/profile" });
  if (!profile.linkedin_url && !profile.github_url && !profile.portfolio_url) {
    missing.push({ label: "LinkedIn", href: "/profile" });
  }
  if (answers && !answers.work_authorized_us) {
    missing.push({ label: "Work Authorization", href: WORK_AUTHORIZATION });
  }
  if (answers && !answers.needs_sponsorship) {
    missing.push({ label: "Visa Sponsorship", href: WORK_AUTHORIZATION });
  }
  return missing;
}
