"use client";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";

export function ResumeUploadDialog({ name }: { name: string | null }) {
  return (
    <Dialog open={name !== null}>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Reading Your Resume</DialogTitle>
          <DialogDescription className="break-words">
            {name ? `Uploading ${name} and reading what it says. ` : ""}This can take up to a
            minute. Keep this page open.
          </DialogDescription>
        </DialogHeader>
        <progress className="accent-brand h-2 w-full" aria-label="Reading your resume" />
      </DialogContent>
    </Dialog>
  );
}
