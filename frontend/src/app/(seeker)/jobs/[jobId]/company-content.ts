import { safeHref } from "../../../../lib/profile-links.ts";

type Content = {
  company: { website: string | null; facts: unknown[] } | null;
  about: boolean;
  connections: { contacts: unknown[]; searches: unknown[] } | null;
};

export function hasCompanyContent({ company, about, connections }: Content) {
  return (
    about ||
    (company?.facts.length ?? 0) > 0 ||
    (company?.website != null && safeHref(company.website) != null) ||
    (connections != null && connections.contacts.length + connections.searches.length > 0)
  );
}
