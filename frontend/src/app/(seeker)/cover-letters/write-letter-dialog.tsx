"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { GrowTextarea } from "@/components/grow-textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Button } from "@/components/ui/button";
import { SegmentedToggle } from "@/components/ui/segmented-control";
import { SelectField } from "@/components/ui/select-field";
import { TextField } from "@/components/ui/text-field";
import { getAISettings } from "@/lib/ai-actions";
import { generateLetter, listLetterJobs, type LetterJob } from "@/lib/letter-actions";
import { type GenerateInput, type Letter, WORD_LIMIT, type Writer } from "@/lib/letters";

import { LETTER_TEXT_BOX } from "./letter-dialog";

const NO_BASE = "none";

/**
 * Write for a Job: the user picks a job they saved or applied to, or pastes
 * a company, title and the posting's text, picks who writes (Local Model, or
 * My Claude, which makes a pending letter their own Claude answers) and
 * optionally a letter to start from. The writer starts as the one in
 * Settings > AI Models, read when the dialog opens (until the user picks). A local model can take a minute, so the button says
 * it is writing; a failed call shows the API's message and keeps the form.
 */
export function WriteLetterDialog({
  open,
  letters,
  onClose,
  onCreated,
}: {
  open: boolean;
  letters: Letter[];
  onClose: () => void;
  onCreated: (letter: Letter) => void;
}) {
  const [mode, setMode] = useState<"job" | "paste">("job");
  const [jobs, setJobs] = useState<LetterJob[] | null>(null);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [jobId, setJobId] = useState("");
  const [company, setCompany] = useState("");
  const [title, setTitle] = useState("");
  const [posting, setPosting] = useState("");
  const [writer, setWriter] = useState<Writer>("local");
  const [hosted, setHosted] = useState(false);
  const picked = useRef(false);
  const [baseId, setBaseId] = useState(NO_BASE);
  const [notes, setNotes] = useState("");
  const [maxWords, setMaxWords] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let live = true;
    void getAISettings().then(({ data }) => {
      if (!live || !data) return;
      setHosted(data.hosted);
      if (!picked.current) setWriter(data.writer);
    });
    return () => {
      live = false;
    };
  }, [open]);

  // Read the saved jobs each time the dialog opens: it stays mounted on the
  // Cover Letters page, so a list read once went stale after the user saved
  // a job on the Jobs page.
  useEffect(() => {
    if (!open) return;
    let live = true;
    void listLetterJobs().then(({ data, error }) => {
      if (!live) return;
      setJobs(data ?? []);
      setJobsError(error);
      // With nothing saved, pasting is the only way in.
      if (data && data.length === 0) setMode("paste");
    });
    return () => {
      live = false;
    };
  }, [open]);

  // A word limit is for the local model; My Claude follows the letter guide.
  const limit = writer !== "local" || maxWords.trim() === "" ? null : Number(maxWords);
  const limitError =
    limit !== null &&
    !(Number.isInteger(limit) && limit >= WORD_LIMIT.min && limit <= WORD_LIMIT.max)
      ? `Enter a whole number from ${WORD_LIMIT.min} to ${WORD_LIMIT.max}, or leave it empty.`
      : null;
  const bases = letters.filter((l) => l.status === "ready" && l.text.trim());
  const canWrite =
    (mode === "job" ? jobId !== "" : company.trim() !== "" && posting.trim() !== "") &&
    !busy &&
    !limitError;

  async function write() {
    setBusy(true);
    setError(null);
    const input: GenerateInput = {
      writer,
      ...(baseId !== NO_BASE ? { base_letter_id: baseId } : {}),
      ...(notes.trim() ? { notes: notes.trim() } : {}),
      ...(limit !== null ? { max_words: limit } : {}),
      ...(mode === "job"
        ? { job_id: jobId }
        : {
            company: company.trim(),
            ...(title.trim() ? { title: title.trim() } : {}),
            posting: posting.trim(),
          }),
    };
    const { data, error } = await generateLetter(input);
    setBusy(false);
    if (!data) return setError(error);
    onCreated(data);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next && !busy) onClose();
      }}
    >
      <DialogContent className="flex max-h-[88vh] flex-col sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Write a Cover Letter</DialogTitle>
          <DialogDescription>
            HireLoop writes only from your experience bank and the posting.
          </DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-0.5">
          <SegmentedToggle
            label="Job Source"
            value={mode}
            onValueChange={(value) => setMode(value as "job" | "paste")}
            options={[
              { value: "job", label: "One of My Jobs" },
              { value: "paste", label: "Paste a Posting" },
            ]}
          />
          {mode === "job" ? (
            jobs == null ? (
              <p className="text-note text-ink-meta">Loading your jobs…</p>
            ) : jobsError ? (
              <p role="alert" className="text-note text-danger">
                {jobsError}
              </p>
            ) : jobs.length === 0 ? (
              <p className="text-note text-ink-meta">
                No jobs yet. Save one or add it to Auto Apply on the{" "}
                <Link href="/jobs" className="underline">
                  Jobs page
                </Link>
                , or{" "}
                <button type="button" className="underline" onClick={() => setMode("paste")}>
                  paste a posting
                </button>
                .
              </p>
            ) : (
              <SelectField
                id="letter-job"
                label="Job"
                value={jobId}
                onValueChange={setJobId}
                placeholder="Pick a job"
                options={jobs.map((job) => ({
                  value: job.id,
                  label: `${job.title} at ${job.company}${job.open ? "" : " (closed)"}`,
                }))}
              />
            )
          ) : (
            <>
              <TextField
                id="letter-company"
                label="Company"
                required
                value={company}
                onChange={(event) => setCompany(event.target.value)}
              />
              <TextField
                id="letter-title"
                label="Job Title"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
              <div className="flex flex-col gap-1">
                <label htmlFor="letter-posting" className="text-label text-ink-muted">
                  Posting Text
                </label>
                <GrowTextarea
                  id="letter-posting"
                  value={posting}
                  placeholder="Paste the job posting"
                  onChange={(event) => setPosting(event.target.value)}
                  className={LETTER_TEXT_BOX}
                />
              </div>
            </>
          )}
          {!hosted && (
            <SelectField
              id="letter-writer"
              label="Who Writes It"
              value={writer}
              onValueChange={(value) => {
                picked.current = true;
                setWriter(value as Writer);
              }}
              options={[
                { value: "local", label: "Local Model" },
                { value: "claude", label: "My Claude" },
              ]}
            />
          )}
          {bases.length > 0 && (
            <SelectField
              id="letter-base"
              label="Start From (Optional)"
              value={baseId}
              onValueChange={setBaseId}
              options={[
                { value: NO_BASE, label: "No Letter" },
                ...bases.map((l) => ({ value: l.id, label: l.name })),
              ]}
            />
          )}
          <TextField
            id="letter-notes"
            label="Notes (Optional)"
            placeholder="Anything to stress or leave out"
            value={notes}
            onChange={(event) => setNotes(event.target.value)}
          />
          {writer === "local" && (
            <TextField
              id="letter-max-words"
              label="Word Limit (Optional)"
              type="number"
              inputMode="numeric"
              min={WORD_LIMIT.min}
              max={WORD_LIMIT.max}
              placeholder="300 to 400 words"
              value={maxWords}
              onChange={(event) => setMaxWords(event.target.value)}
            />
          )}
          {writer === "local" && limitError && (
            <p role="alert" className="text-note text-danger">
              {limitError}
            </p>
          )}
          {writer === "claude" && (
            <p className="text-note text-ink-meta">
              Your Claude or ChatGPT writes it. The letter waits here until you open it and say
              &apos;Answer my HireLoop questions&apos;. Connect it in Settings, then AI Models.
            </p>
          )}
          {error && (
            <p role="alert" className="text-note text-danger">
              {error}
            </p>
          )}
        </div>
        <DialogFooter>
          <Button variant="secondary" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!canWrite || busy} onClick={() => void write()}>
            {busy ? "Writing…" : "Write Letter"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
