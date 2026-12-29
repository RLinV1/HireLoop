"use client";

import { ConfettiIcon } from "@phosphor-icons/react/ssr";
import { useRef, useState } from "react";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/shadcn/dialog";
import { Badge } from "@/components/ui/badge";
import { IconButton } from "@/components/ui/icon-button";
import { cn } from "@/lib/cn";
import { formatDate } from "@/lib/format-date";
import releases from "@/lib/whats-new.json";

const headline = (changes: string[]) => changes[0].replace(/\.$/, "");

export function WhatsNewDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        ref={popup}
        initialFocus={popup}
        className="h-[min(24rem,calc(100dvh-2rem))] gap-0 overflow-hidden p-0 sm:max-w-2xl"
      >
        <DialogHeader className="border-border-subtle border-b px-5 py-3.5">
          <DialogTitle>What&apos;s New</DialogTitle>
        </DialogHeader>
        <Releases />
      </DialogContent>
    </Dialog>
  );
}

function Releases() {
  const [picked, setPicked] = useState(releases[0]);
  const [, ...more] = picked.changes;

  return (
    <div className="flex min-h-0 flex-1 flex-col-reverse sm:flex-row">
      <nav
        aria-label="All Updates"
        className="border-border-subtle max-h-44 shrink-0 overflow-y-auto border-t p-2 sm:max-h-none sm:w-56 sm:border-t-0 sm:border-r"
      >
        <ul className="flex flex-col gap-0.5">
          {releases.map((release) => {
            const current = release === picked;
            return (
              <li key={release.version}>
                <button
                  type="button"
                  aria-current={current || undefined}
                  onClick={() => setPicked(release)}
                  className={cn(
                    "rounded-control focus-visible:ring-brand-ring flex w-full flex-col gap-0.5 px-3 py-2 text-left transition-colors duration-150 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset",
                    current ? "bg-brand-tint text-brand" : "text-ink hover:bg-hover",
                  )}
                >
                  <span className={cn("text-note", !current && "text-ink-muted")}>
                    {formatDate(release.date)}
                  </span>
                  <span className="text-label line-clamp-2 font-medium">
                    {headline(release.changes)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </nav>

      <div
        role="region"
        aria-labelledby="release-headline"
        tabIndex={0}
        className="focus-visible:ring-brand-ring min-h-0 flex-1 overflow-y-auto p-5 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset sm:p-6"
      >
        <p className="text-note text-ink-muted flex items-center gap-2">
          <time dateTime={picked.date}>{formatDate(picked.date)}</time>
          <Badge variant="tag" tone="inert">
            Version {picked.version}
          </Badge>
        </p>
        <h3 id="release-headline" className="text-title text-ink mt-2 text-balance">
          {headline(picked.changes)}
        </h3>
        {more.length > 0 && (
          <ul className="text-body text-ink-muted marker:text-ink-subtle mt-4 flex list-disc flex-col gap-2 pl-5">
            {more.map((change) => (
              <li key={change}>{change}</li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

export function WhatsNewButton({ className }: { className?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <IconButton label="What's New" className={className} onClick={() => setOpen(true)}>
        <ConfettiIcon aria-hidden className="size-6" />
      </IconButton>
      <WhatsNewDialog open={open} onOpenChange={setOpen} />
    </>
  );
}
