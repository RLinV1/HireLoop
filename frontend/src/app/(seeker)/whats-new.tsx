"use client";

import { ConfettiIcon } from "@phosphor-icons/react/ssr";
import { useState } from "react";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { IconButton } from "@/components/ui/icon-button";
import { formatDate } from "@/lib/format-date";
import releases from "@/lib/whats-new.json";

export function WhatsNewDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[min(36rem,calc(100dvh-2rem))] sm:max-w-md">
        <DialogHeader>
          <DialogTitle>What&apos;s New</DialogTitle>
        </DialogHeader>
        <DialogBody
          role="region"
          aria-label="Releases"
          tabIndex={0}
          className="focus-visible:ring-brand-ring focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
        >
          {releases.map(({ version, date, changes }) => (
            <section key={version} aria-labelledby={`release-${version}`}>
              <div className="flex items-baseline justify-between gap-4">
                <h3 id={`release-${version}`} className="text-label text-ink font-medium">
                  Version {version}
                </h3>
                <time dateTime={date} className="text-note text-ink-muted shrink-0">
                  {formatDate(date)}
                </time>
              </div>
              <ul className="text-body text-ink-muted mt-1 flex list-disc flex-col gap-1 pl-5">
                {changes.map((change) => (
                  <li key={change}>{change}</li>
                ))}
              </ul>
            </section>
          ))}
        </DialogBody>
      </DialogContent>
    </Dialog>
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
