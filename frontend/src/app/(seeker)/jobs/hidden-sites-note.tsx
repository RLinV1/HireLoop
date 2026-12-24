import { TextLink } from "@/components/ui/text-link";

import { hidesSites, type FeedFilters } from "./filter-query";
import { getSavedPreferences } from "./listings";

export async function HiddenSitesNote({
  filters,
  className,
}: {
  filters: FeedFilters;
  className?: string;
}) {
  if (!hidesSites(await getSavedPreferences(), filters)) return null;
  return (
    <span className={className}>
      Jobs on sites you turned off are hidden.{" "}
      <TextLink href="/settings/preferences">Settings &gt; Job Preferences</TextLink>
    </span>
  );
}
