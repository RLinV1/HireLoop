import { CaretRightIcon } from "@phosphor-icons/react/ssr";

import { ADMIN_PAGES } from "@/app/admin/pages";
import Link from "@/components/intent-link";

const ABOUT: Record<(typeof ADMIN_PAGES)[number]["href"], string> = {
  "/admin/scrape-health": "Job boards read and failed",
  "/admin/fill-health": "How well forms get filled",
  "/admin/resume-reading": "Resumes read by AI",
  "/admin/fill-reports": "Problems people reported",
};

export function HealthLinks() {
  return (
    <ul className="border-border-surface bg-panel divide-border-subtle rounded-card divide-y border">
      {ADMIN_PAGES.map(({ href, label, icon: Icon }) => (
        <li key={href}>
          <Link
            href={href}
            className="hover:bg-hover focus-visible:ring-brand-ring flex items-center gap-3 px-4 py-3 transition-colors focus-visible:ring-2 focus-visible:outline-none"
          >
            <Icon aria-hidden className="text-ink-meta size-[18px]" />
            <span className="min-w-0 flex-1">
              <span className="text-label text-ink block font-medium">{label}</span>
              <span className="text-note text-ink-meta block">{ABOUT[href]}</span>
            </span>
            <CaretRightIcon aria-hidden className="text-ink-meta size-4" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
