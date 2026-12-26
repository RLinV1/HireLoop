import { CaretRightIcon, LaptopIcon } from "@phosphor-icons/react/ssr";

import Link from "@/components/intent-link";
import { DESKTOP_PAGE } from "@/lib/desktop-app";

export function DesktopOffer() {
  return (
    <Link
      href={DESKTOP_PAGE}
      className="bg-panel shadow-tile hover:bg-hover focus-visible:ring-brand-ring hidden items-center gap-3 rounded-[1.25rem] px-5 py-3 transition-colors focus-visible:ring-2 focus-visible:outline-none @4xl/main:flex"
    >
      <span className="bg-brand-tint text-brand grid size-9 shrink-0 place-items-center rounded-full">
        <LaptopIcon aria-hidden className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="text-label text-ink block font-medium">Try the Desktop App</span>
        <span className="text-note text-ink-meta block">
          HireLoop in its own window, with a notification when a job needs you.
        </span>
      </span>
      <CaretRightIcon aria-hidden className="text-ink-meta size-4 shrink-0" />
    </Link>
  );
}
