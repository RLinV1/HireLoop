import { TabRow } from "@/components/ui/tab-row";

import { INFO_PARTS, partHref } from "../auto-apply/info/sections";

export function DocumentTabs({
  view,
  className,
}: {
  view: "resumes" | "cover-letters" | "info";
  className?: string;
}) {
  return (
    <TabRow
      label="Documents"
      value={view}
      className={className}
      options={[
        { value: "resumes", label: "Resumes", href: "/resumes" },
        { value: "cover-letters", label: "Cover Letters", href: "/cover-letters" },
        { value: "info", label: "Application Info", href: partHref(INFO_PARTS[0].key) },
      ]}
    />
  );
}
