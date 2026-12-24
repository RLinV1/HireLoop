import { safeHref } from "../../../../lib/profile-links.ts";

type Content = {
  company: { website: string | null; facts: unknown[] } | null;
  about: boolean;
};

export function hasCompanyContent({ company, about }: Content) {
  return (
    about ||
    (company?.facts.length ?? 0) > 0 ||
    (company?.website != null && safeHref(company.website) != null)
  );
}
