"use client";

import { useState } from "react";

import { FileIcon } from "@/components/icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { RESUME_ROW } from "@/components/resume-row";

export function SentLetterRow({ name, text }: { name: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <li>
      <div className={RESUME_ROW}>
        <FileIcon className="text-ink-meta size-5 shrink-0" />
        <div className="min-w-0 flex-1">
          <button
            type="button"
            aria-label={`View cover letter ${name}`}
            onClick={() => setOpen(true)}
            className="text-label text-ink block w-full cursor-pointer truncate text-left"
          >
            {name}
          </button>
          <p className="text-note text-ink-meta">Cover letter</p>
        </div>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="flex max-h-[88vh] flex-col sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="pr-8">{name}</DialogTitle>
            <DialogDescription>The cover letter this application sent.</DialogDescription>
          </DialogHeader>
          <p className="text-body text-ink min-h-0 overflow-y-auto break-words whitespace-pre-line">
            {text}
          </p>
        </DialogContent>
      </Dialog>
    </li>
  );
}
