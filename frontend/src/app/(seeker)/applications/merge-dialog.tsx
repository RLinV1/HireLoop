"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { ConfirmButtons } from "@/components/ui/confirm-buttons";
import { RadioRow } from "@/components/ui/radio-row";
import { useToast } from "@/components/ui/toast";
import { API_UNREACHABLE } from "@/lib/api-answer";
import { mergeJobs } from "@/lib/duplicate-actions";
import { deletedMessage } from "@/lib/duplicates";

import type { Application } from "../tracker";

export type Mergeable = Pick<Application, "id" | "role" | "company" | "location" | "source">;

export function MergeDialog({
  rows,
  onClose,
  onMerged,
}: {
  rows: Mergeable[];
  onClose: () => void;
  onMerged: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [keep, setKeep] = useState(rows[0].id);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const drop = rows.filter((row) => row.id !== keep).map((row) => row.id);

  function merge() {
    if (busy) return;
    start(async () => {
      const answer = await mergeJobs(keep, drop).catch(() => ({ error: API_UNREACHABLE }));
      setError(answer.error);
      if (answer.error) return;
      onMerged();
      router.refresh();
      toast.show({ message: deletedMessage(drop.length) });
    });
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Which One Do You Keep?</DialogTitle>
          <DialogDescription>
            The other {drop.length === 1 ? "job is" : "jobs are"} deleted for everyone, and
            everyone&apos;s applications move to the one you keep. You can restore it in Admin,
            Duplicates.
          </DialogDescription>
        </DialogHeader>
        <DialogBody>
          <div role="radiogroup" aria-label="Job to Keep" className="flex flex-col gap-2">
            {rows.map((row) => (
              <RadioRow
                key={row.id}
                name="keep-job"
                checked={row.id === keep}
                onChange={() => setKeep(row.id)}
              >
                {row.role}
                <span className="text-note text-ink-meta block">
                  {[row.company, row.location, row.source].filter(Boolean).join(" · ")}
                </span>
              </RadioRow>
            ))}
          </div>
          <p role="alert" className="text-body text-danger empty:hidden">
            {error}
          </p>
        </DialogBody>
        <DialogFooter>
          <ConfirmButtons act={`Delete ${drop.length}`} onKeep={onClose} onAct={merge} />
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
