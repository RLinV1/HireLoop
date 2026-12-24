"use client";

import { useEffect, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Button } from "@/components/ui/button";

const SLOW_MS = 90_000;

export function ResumeUploadDialog({ name }: { name: string | null }) {
  return name === null ? null : <Reading key={name} name={name} />;
}

function Reading({ name }: { name: string }) {
  const [slow, setSlow] = useState(false);
  const [open, setOpen] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Dialog open={open}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Reading Your Resume</DialogTitle>
          <DialogDescription className="break-words">
            Uploading {name} and reading what it says. This can take up to a minute. Keep this page
            open.
          </DialogDescription>
        </DialogHeader>
        <progress className="accent-brand h-2 w-full" aria-label="Reading your resume" />
        {slow && (
          <DialogFooter>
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
