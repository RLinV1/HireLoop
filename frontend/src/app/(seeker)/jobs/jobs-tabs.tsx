import { TabLinks } from "@/components/ui/tabs";

export function JobsTabs({ view, className }: { view: "jobs" | "companies"; className?: string }) {
  return (
    <TabLinks
      ruled
      label="Jobs"
      value={view}
      className={className}
      options={[
        { value: "jobs", label: "Jobs", href: "/jobs" },
        { value: "companies", label: "Companies", href: "/companies" },
      ]}
    />
  );
}
