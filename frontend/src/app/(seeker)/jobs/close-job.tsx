"use client";

import { ProhibitIcon } from "@phosphor-icons/react/ssr";
import { usePathname, useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Button } from "@/components/ui/button";
import { IconButton } from "@/components/ui/icon-button";
import { useToast } from "@/components/ui/toast";
import { API_UNREACHABLE } from "@/lib/api-answer";
import { closeJobs, reopenJobs } from "@/lib/duplicate-actions";

export type ClosableJob = { id: string; title: string; company: string };

export function CloseJobDialog({
  jobs,
  open,
  onOpenChange,
  onClosed,
}: {
  jobs: ClosableJob[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onClosed?: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const ids = jobs.map((job) => job.id);
  const one = jobs.length === 1;

  function change(next: boolean) {
    setError(null);
    onOpenChange(next);
  }

  function close() {
    if (busy) return;
    start(async () => {
      const answer = await closeJobs(ids).catch(() => ({ error: API_UNREACHABLE }));
      setError(answer.error);
      if (answer.error) return;
      onOpenChange(false);
      router.refresh();
      onClosed?.();
      toast.show({
        message: one ? "Job closed for everyone." : `${jobs.length} jobs closed for everyone.`,
        action: {
          label: "Undo",
          onClick: async () => {
            const undone = await reopenJobs(ids).catch(() => ({ error: API_UNREACHABLE }));
            router.refresh();
            if (undone.error) toast.show({ message: undone.error });
          },
        },
      });
    });
  }

  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{one ? "Close This Job?" : `Close ${jobs.length} Jobs?`}</DialogTitle>
          <DialogDescription>
            {one ? `${jobs[0].title} at ${jobs[0].company} leaves` : "They leave"} the Jobs page for
            everyone. People who track {one ? "it" : "them"} keep their applications.
          </DialogDescription>
        </DialogHeader>
        {error && (
          <DialogBody>
            <p role="alert" className="text-body text-danger">
              {error}
            </p>
          </DialogBody>
        )}
        <DialogFooter>
          <Button variant="secondary" disabled={busy} onClick={() => change(false)}>
            Cancel
          </Button>
          <Button disabled={busy} onClick={close}>
            {busy ? "Closing…" : one ? "Close Job" : "Close Jobs"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function CloseJobButton({ job }: { job: ClosableJob }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const onJobs = usePathname().startsWith("/jobs");
  return (
    <>
      <IconButton
        label={`Close ${job.title} for everyone`}
        tooltip="Close Job (Admin)"
        variant="glyph"
        onClick={() => setOpen(true)}
      >
        <ProhibitIcon aria-hidden className="size-4" />
      </IconButton>
      <CloseJobDialog
        jobs={[job]}
        open={open}
        onOpenChange={setOpen}
        onClosed={() => onJobs && router.push("/jobs")}
      />
    </>
  );
}
