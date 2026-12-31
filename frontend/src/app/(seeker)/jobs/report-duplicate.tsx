"use client";

import { useEffect, useState, useTransition } from "react";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Checkbox } from "@/components/shadcn/checkbox";
import { TextAreaField } from "@/components/text-area-field";
import { Button } from "@/components/ui/button";
import { OPTION_ROW } from "@/components/ui/radio-row";
import { SearchField } from "@/components/ui/search-field";
import { useToast } from "@/components/ui/toast";
import { API_UNREACHABLE } from "@/lib/api-answer";
import { findDuplicates, reportDuplicates } from "@/lib/duplicate-actions";
import { DUPLICATE_NOTE_MAX, DUPLICATES_MAX, type DuplicateOption } from "@/lib/duplicates";

export function ReportDuplicate({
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
          <DialogTitle>Report as Duplicate</DialogTitle>
          <DialogDescription>
            Pick every job that is the same as {title} at {company}. An admin decides which one
            stays.
          </DialogDescription>
        </DialogHeader>
        {open && <Form jobId={jobId} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}

function Form({ jobId, onDone }: { jobId: string; onDone: () => void }) {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [found, setFound] = useState<DuplicateOption[] | null>(null);
  const [picked, setPicked] = useState<DuplicateOption[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();

  useEffect(() => {
    let current = true;
    const wait = setTimeout(
      async () => {
        const answer = await findDuplicates(jobId, q.trim()).catch(() => ({
          data: null,
          error: API_UNREACHABLE,
        }));
        if (!current) return;
        setFound(answer.data ?? []);
        setError(answer.error);
      },
      q ? 250 : 0,
    );
    return () => {
      current = false;
      clearTimeout(wait);
    };
  }, [jobId, q]);

  const rows = [
    ...picked,
    ...(found ?? []).filter((job) => !picked.some((other) => other.id === job.id)),
  ];

  function toggle(job: DuplicateOption, on: boolean) {
    setPicked((now) => (on ? [...now, job] : now.filter((other) => other.id !== job.id)));
  }

  function send() {
    start(async () => {
      const answer = await reportDuplicates(
        jobId,
        picked.map((job) => job.id),
        note,
      ).catch(() => ({ error: API_UNREACHABLE }));
      setError(answer.error);
      if (answer.error) return;
      toast.show({ message: "Reported. An admin will look at it." });
      onDone();
    });
  }

  return (
    <>
      <DialogBody>
        <SearchField
          id="duplicate-search"
          label="Find the Other Job"
          placeholder="Search title or company"
          maxLength={200}
          value={q}
          onChange={(event) => setQ(event.target.value)}
        />
        <div
          role="group"
          aria-label="Jobs"
          className="flex max-h-72 flex-col gap-2 overflow-y-auto"
        >
          {rows.map((job) => {
            const on = picked.some((other) => other.id === job.id);
            return (
              <label key={job.id} className={OPTION_ROW}>
                <Checkbox
                  checked={on}
                  disabled={!on && picked.length >= DUPLICATES_MAX}
                  onCheckedChange={(checked) => toggle(job, checked === true)}
                />
                <span className="min-w-0 break-words">
                  {job.title}
                  <span className="text-note text-ink-meta block">
                    {[job.company, job.location].filter(Boolean).join(" · ")}
                  </span>
                </span>
              </label>
            );
          })}
          {found && rows.length === 0 && !error && (
            <p className="text-body text-ink-meta py-4 text-center">
              {q ? "No jobs match." : "No other jobs from this company. Search for the other one."}
            </p>
          )}
        </div>
        <TextAreaField
          id="duplicate-note"
          label="Note (Optional)"
          rows={2}
          maxLength={DUPLICATE_NOTE_MAX}
          value={note}
          onChange={(event) => setNote(event.target.value)}
        />
        <p role="alert" className="text-body text-danger empty:hidden">
          {error}
        </p>
      </DialogBody>
      <DialogFooter>
        <Button onClick={send} disabled={busy || picked.length === 0}>
          {busy ? "Sending…" : "Report"}
        </Button>
      </DialogFooter>
    </>
  );
}
