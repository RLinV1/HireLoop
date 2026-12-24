"use client";

import { useEffect, useState } from "react";

import { FileTextIcon } from "@phosphor-icons/react/ssr";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress-bar";
import { estimatedPercent } from "@/lib/estimated-percent";

const SLOW_MS = 90_000;

export function ResumeUploadDialog({ name }: { name: string | null }) {
  return name === null ? null : <Reading key={name} name={name} />;
}

function Reading({ name }: { name: string }) {
  const [slow, setSlow] = useState(false);
  const [open, setOpen] = useState(true);
  const [percent, setPercent] = useState(0);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    const start = performance.now();
    const ticker = setInterval(() => setPercent(estimatedPercent(performance.now() - start)), 300);
    return () => {
      clearTimeout(timer);
      clearInterval(ticker);
    };
  }, []);

  return (
    <Dialog open={open}>
      <DialogContent showCloseButton={false} className="gap-6 p-6 sm:max-w-md">
        <DialogHeader className="items-center text-center">
          <span className="bg-brand-tint text-brand rounded-card mb-2 flex size-12 items-center justify-center">
            <FileTextIcon aria-hidden className="size-6" />
          </span>
          <DialogTitle>Reading Your Resume</DialogTitle>
          <DialogDescription className="w-full">
            <span className="text-ink block truncate font-medium" title={name}>
              {name}
            </span>
            This can take up to a minute. Keep this page open.
          </DialogDescription>
        </DialogHeader>
        <div className="flex items-center gap-3">
          <ProgressBar label="Reading your resume" value={percent} />
          <span
            aria-hidden
            className="text-label text-ink w-10 shrink-0 text-right font-medium tabular-nums"
          >
            {percent}%
          </span>
        </div>
        {slow && (
          <DialogFooter className="-mx-6 -mb-6">
            <p role="status" className="text-note text-ink-meta sm:mr-auto">
              This is taking longer than usual.
            </p>
            <Button variant="secondary" size="sm" onClick={() => setOpen(false)}>
              Hide This
            </Button>
          </DialogFooter>
        )}
      </DialogContent>
    </Dialog>
  );
}
