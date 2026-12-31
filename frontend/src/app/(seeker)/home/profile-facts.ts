type Entry = {
  section: string;
  title: string;
  organization: string | null;
  degree: string | null;
  field_of_study: string | null;
};

const join = (parts: (string | null | undefined)[], by: string) =>
  parts.filter(Boolean).join(by) || null;

export function background({ entries }: { entries: Entry[] }) {
  const school = entries.find((e) => e.section === "education");
  const job = entries.find((e) => e.section === "experience");
  return {
    education: school
      ? join([school.title, join([school.degree, school.field_of_study], ", ")], " · ")
      : null,
    experience: job ? join([job.title, job.organization], " · ") : null,
  };
}
