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
import { TextAreaField } from "@/components/text-area-field";
import { Button } from "@/components/ui/button";
import { RadioRow } from "@/components/ui/radio-row";
import { useToast } from "@/components/ui/toast";
import { API_UNREACHABLE } from "@/lib/api-answer";
import { mergeJobs, reportJob } from "@/lib/duplicate-actions";
import { DUPLICATE_NOTE_MAX, keptMessage } from "@/lib/duplicates";

import type { Application } from "../tracker";

export type Mergeable = Pick<Application, "id" | "role" | "company" | "location" | "source">;

export function MergeDialog({
  admin,
  rows,
  onClose,
  onMerged,
}: {
  admin: boolean;
  rows: Mergeable[];
  onClose: () => void;
  onMerged: () => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const [keep, setKeep] = useState(rows[0].id);
  const [note, setNote] = useState("");
  const [sure, setSure] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const kept = rows.find((row) => row.id === keep) ?? rows[0];
  const others = rows.filter((row) => row.id !== keep).map((row) => row.id);

  function send() {
    if (busy) return;
    start(async () => {
      const answer = await (
        admin
          ? mergeJobs(keep, others)
          : reportJob(keep, { reason: "duplicate", jobIds: others, keepId: keep, note })
      ).catch(() => ({ error: API_UNREACHABLE }));
      setError(answer.error);
      if (answer.error) return;
      onMerged();
      if (admin) router.refresh();
      toast.show({
        message: admin ? keptMessage(others.length) : "Reported. An admin will look at it.",
      });
    });
  }

  const alert = (
    <p role="alert" className="text-body text-danger empty:hidden">
      {error}
    </p>
  );

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{sure ? "Are You Sure?" : "Select the Job to Keep"}</DialogTitle>
          <DialogDescription>
            {sure
              ? `You keep ${kept.role} at ${kept.company}. Everyone's applications move to it, and the other ${others.length === 1 ? "copy leaves" : `${others.length} copies leave`} HireLoop. You can undo this in Admin, Job Reports for 90 days.`
              : admin
                ? "These are copies of one job. Pick the one that stays."
                : "Pick the one that should stay. An admin looks at your report, and nothing changes until then."}
          </DialogDescription>
        </DialogHeader>
        {sure ? (
          error && <DialogBody>{alert}</DialogBody>
        ) : (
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
            {!admin && (
              <TextAreaField
                id="merge-note"
                label="Note (Optional)"
                rows={2}
                maxLength={DUPLICATE_NOTE_MAX}
                value={note}
                onChange={(event) => setNote(event.target.value)}
              />
            )}
            {alert}
          </DialogBody>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            Cancel
          </Button>
          {sure ? (
            <Button key="sure" onClick={send} disabled={busy}>
              {busy ? "Keeping…" : "Yes, Keep This Job"}
            </Button>
          ) : admin ? (
            <Button key="keep" onClick={() => setSure(true)}>
              Keep This Job
            </Button>
          ) : (
            <Button key="report" onClick={send} disabled={busy}>
              {busy ? "Sending…" : "Send Report"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
