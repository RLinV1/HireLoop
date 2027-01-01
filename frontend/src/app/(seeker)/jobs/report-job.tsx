"use client";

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
import { TextAreaField } from "@/components/text-area-field";
import { Button } from "@/components/ui/button";
import { RadioRow } from "@/components/ui/radio-row";
import { useToast } from "@/components/ui/toast";
import { API_UNREACHABLE } from "@/lib/api-answer";
import { reportJob } from "@/lib/duplicate-actions";
import {
  canReport,
  DUPLICATE_NOTE_MAX,
  REPORT_REASONS,
  type DuplicateOption,
  type JobReport,
  type ReportReason,
} from "@/lib/duplicates";

import { DuplicateSearch } from "./duplicate-search";

export function ReportJob({
  jobId,
  title,
  company,
  open,
  onOpenChange,
}: {
  jobId: string;
  title: string;
  company: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Report Job</DialogTitle>
          <DialogDescription>
            What is wrong with {title} at {company}? An admin reads every report.
          </DialogDescription>
        </DialogHeader>
        {open && <Form jobId={jobId} onClose={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Form({ jobId, onClose }: { jobId: string; onClose: () => void }) {
  const toast = useToast();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [picked, setPicked] = useState<DuplicateOption[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const report: JobReport | null = reason && {
    reason,
    jobIds: reason === "duplicate" ? picked.map((job) => job.id) : [],
    note,
  };

  function send() {
    if (busy || !report) return;
    start(async () => {
      const answer = await reportJob(jobId, report).catch(() => ({ error: API_UNREACHABLE }));
      setError(answer.error);
      if (answer.error) return;
      toast.show({ message: "Reported. An admin will look at it." });
      onClose();
    });
  }

  return (
    <>
      <DialogBody>
        <div role="radiogroup" aria-label="Reason" className="grid gap-2 sm:grid-cols-2">
          {REPORT_REASONS.map((option) => (
            <RadioRow
              key={option.value}
              name="report-reason"
              checked={reason === option.value}
              onChange={() => setReason(option.value)}
            >
              {option.label}
            </RadioRow>
          ))}
        </div>
        {reason === "duplicate" && (
          <DuplicateSearch jobId={jobId} picked={picked} onPicked={setPicked} />
        )}
        {reason && (
          <TextAreaField
            id="report-note"
            label={reason === "other" ? "What Is Wrong?" : "Note (Optional)"}
            rows={3}
            maxLength={DUPLICATE_NOTE_MAX}
            value={note}
            onChange={(event) => setNote(event.target.value)}
          />
        )}
        <p role="alert" className="text-body text-danger empty:hidden">
          {error}
        </p>
      </DialogBody>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button onClick={send} disabled={busy || !report || !canReport(report)}>
          {busy ? "Sending…" : "Send Report"}
        </Button>
      </DialogFooter>
    </>
  );
}
