import { STATUS_OPTIONS, type AutofillAnswers } from "../../../lib/autofill-answers.ts";

type Entry = {
  section: string;
  title: string;
  organization: string | null;
  degree: string | null;
  field_of_study: string | null;
};

const join = (parts: (string | null | undefined)[], by: string) =>
  parts.filter(Boolean).join(by) || null;

export function background(bank: {
  entries: Entry[];
  skills: { name: string }[];
  resumes: { name: string; primary: boolean }[];
}) {
  const school = bank.entries.find((e) => e.section === "education");
  const job = bank.entries.find((e) => e.section === "experience");
  const seen = new Set<string>();
  const skills = bank.skills
    .map((s) => s.name)
    .filter((name) => !seen.has(name.toLowerCase()) && seen.add(name.toLowerCase()));
  return {
    education: school
      ? join([school.title, join([school.degree, school.field_of_study], ", ")], " · ")
      : null,
    experience: job ? join([job.title, job.organization], " · ") : null,
    skills: join(skills, ", "),
    resume: bank.resumes.find((r) => r.primary)?.name ?? null,
  };
}

export function workAuthorization(
  answers: Pick<
    AutofillAnswers,
    "work_authorized_us" | "needs_sponsorship" | "work_authorization_status"
  >,
): string | null {
  if (!answers.work_authorized_us || !answers.needs_sponsorship) return null;
  const status = STATUS_OPTIONS.find((o) => o.value === answers.work_authorization_status)?.label;
  const allowed = answers.work_authorized_us === "yes";
  return [
    status ?? (allowed ? "Authorized in the U.S." : "Not Authorized in the U.S."),
    answers.needs_sponsorship === "yes" ? "Needs Sponsorship" : "No Sponsorship Needed",
  ].join(" · ");
}
