"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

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
import { useToast } from "@/components/ui/toast";
import type { ResumeItem } from "@/lib/resume-actions";

import { recordApplied } from "../jobs/record-applied";
import {
  loadChoices,
  NO_RESUME,
  NoResumeCard,
  ResumeLists,
  ResumeListsSkeleton,
  type Choice,
} from "../jobs/resume-picker";
import type { Application } from "../tracker";

type Applied = Pick<Application, "id" | "role" | "company" | "sentResume">;

export function PickSentResume({
  app,
  label,
  className,
}: {
  app: Applied;
  label: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" className={className} onClick={() => setOpen(true)}>
        {label}
        <span className="sr-only">
          {" "}
          (the resume you sent for {app.role} at {app.company})
        </span>
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl" onClick={(event) => event.stopPropagation()}>
          {open && <PickBody app={app} onClose={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function PickBody({ app, onClose }: { app: Applied; onClose: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const recorded = app.sentResume?.choice ?? null;
  const [choices, setChoices] = useState<Choice[] | null>(null);
  const [uploads, setUploads] = useState<ResumeItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [picked, setPicked] = useState(recorded);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const read = await loadChoices(app.id);
    setChoices(read.choices);
    setUploads(read.uploads);
    if (read.error) setError(read.error);
  }, [app.id]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  const choice = choices?.find((c) => c.key === picked);
  const ready = picked !== recorded && (choice != null || picked === NO_RESUME);

  async function save() {
    setBusy(true);
    setError(null);
    const failed = await recordApplied(app.id, choice?.source ?? null);
    setBusy(false);
    if (failed) return setError(failed);
    toast.show({ message: `Saved the resume you sent for ${app.role}.` });
    onClose();
    router.refresh();
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Which Resume Did You Send?</DialogTitle>
        <DialogDescription>
          Select the resume you sent to {app.company} for {app.role}. HireLoop keeps a copy as the
          resume is now.
        </DialogDescription>
      </DialogHeader>
      <DialogBody>
        {choices == null ? (
          <ResumeListsSkeleton />
        ) : (
          <ResumeLists
            name="sent-resume"
            choices={choices}
            empty="None yet. Upload the file you sent."
            picked={picked}
            onPick={setPicked}
            upload={{
              uploads,
              onUploaded: async (id) => {
                await load();
                setPicked(`uploaded:${id}`);
              },
              onBusyChange: setUploading,
            }}
          />
        )}
        {app.sentResume && choices != null && (
          <NoResumeCard name="sent-resume" picked={picked} onPick={setPicked} />
        )}
        {error && (
          <p role="alert" className="text-note text-danger">
            {error}
          </p>
        )}
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={() => void save()} disabled={busy || uploading || !ready}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </DialogFooter>
    </>
  );
}
