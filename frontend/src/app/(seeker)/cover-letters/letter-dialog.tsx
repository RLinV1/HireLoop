"use client";

import { CopySimpleIcon, FileArrowDownIcon, StarIcon } from "@phosphor-icons/react/ssr";
import { useState } from "react";

import { ClaimsNotice } from "@/components/claims-notice";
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
import { ConfirmButtons } from "@/components/ui/confirm-buttons";
import { FIELD_CONTROL, TextField } from "@/components/ui/text-field";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";
import { deleteLetter, downloadLetter, updateLetter } from "@/lib/letter-actions";
import {
  downloadOptions,
  jobLabel,
  PENDING_NOTE,
  type DownloadFormat,
  type Letter,
} from "@/lib/letters";
import { saveFile } from "@/lib/save-file";

import { LetterBadges } from "./letter-badges";

export const LETTER_TEXT_BOX = cn(
  FIELD_CONTROL,
  "field-sizing-content max-h-[45vh] min-h-40 px-3.5 py-2.5",
);

/**
 * One letter from the library, over the list: its text at reading width,
 * and what the user can do with it. Edit changes the name and the text (an
 * edited written letter is marked Edited by the API), Set as Default makes
 * it the letter the extension uses when no letter fits a job, Download
 * saves it as PDF, Word, Text or (an upload) the original file, and Delete
 * asks first. A pending letter shows what it waits for and a failed one its
 * error; neither has text to edit or download.
 */
export function LetterDialog({
  letter,
  onClose,
  onChanged,
  onDeleted,
}: {
  letter: Letter | null;
  onClose: () => void;
  onChanged: (letter: Letter) => void;
  onDeleted: (id: string) => void;
}) {
  return (
    <Dialog
      open={letter != null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="flex max-h-[88vh] flex-col sm:max-w-2xl">
        {/* Keyed by the letter, so one letter's edit never carries to the next. */}
        {letter && (
          <LetterBody
            key={letter.id}
            letter={letter}
            onChanged={onChanged}
            onDeleted={(id) => {
              onDeleted(id);
              onClose();
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}

function LetterBody({
  letter,
  onChanged,
  onDeleted,
}: {
  letter: Letter;
  onChanged: (letter: Letter) => void;
  onDeleted: (id: string) => void;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(letter.name);
  const [text, setText] = useState(letter.text);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ready = letter.status === "ready";
  const downloads = downloadOptions(letter);
  const label = jobLabel(letter);

  async function save() {
    const trimmed = name.trim();
    if (!trimmed) return setError("Give the letter a name.");
    setBusy(true);
    setError(null);
    const { data, error } = await updateLetter(letter.id, {
      ...(trimmed !== letter.name ? { name: trimmed } : {}),
      ...(text !== letter.text ? { text } : {}),
    });
    setBusy(false);
    if (!data) return setError(error);
    onChanged(data);
    setEditing(false);
    toast.show({ message: "Cover letter saved." });
  }

  async function makeDefault() {
    setBusy(true);
    setError(null);
    const { data, error } = await updateLetter(letter.id, { is_default: true });
    setBusy(false);
    if (!data) return setError(error);
    onChanged(data);
    toast.show({ message: "This is now your default cover letter." });
  }

  async function download(format: DownloadFormat) {
    setBusy(true);
    setError(null);
    const { data, error } = await downloadLetter(letter.id, format, letter.name);
    setBusy(false);
    if (!data) return setError(error);
    saveFile(data);
  }

  async function remove() {
    setBusy(true);
    setError(null);
    const { error } = await deleteLetter(letter.id);
    setBusy(false);
    if (error) return setError(error);
    toast.show({ message: "Cover letter deleted." });
    onDeleted(letter.id);
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(letter.text);
      toast.show({ message: "Cover letter copied." });
    } catch {
      toast.show({ message: "Couldn't copy the cover letter." });
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle className="pr-8">{letter.name}</DialogTitle>
        <DialogDescription className="flex flex-wrap items-center gap-2">
          {label && <span>{label}</span>}
          <LetterBadges letter={letter} />
        </DialogDescription>
      </DialogHeader>

      {editing ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto">
          <TextField
            id="letter-name"
            label="Name"
            value={name}
            maxLength={120}
            onChange={(event) => setName(event.target.value)}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="letter-text" className="text-label text-ink-muted">
              Letter
            </label>
            <GrowTextarea
              id="letter-text"
              value={text}
              onChange={(event) => setText(event.target.value)}
              className={LETTER_TEXT_BOX}
            />
          </div>
        </div>
      ) : letter.status === "pending" ? (
        <p className="text-body text-ink">{PENDING_NOTE}</p>
      ) : letter.status === "failed" ? (
        <p role="alert" className="text-body text-danger">
          {letter.error ?? "HireLoop could not write this letter."}
        </p>
      ) : (
        <div className="text-body text-ink min-h-0 max-w-(--measure-prose) flex-1 overflow-y-auto whitespace-pre-wrap">
          {letter.text || "This letter has no text. Edit it to add some."}
        </div>
      )}

      <ClaimsNotice claims={letter.claims ?? []} />

      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}

      {asking ? (
        <DialogFooter className="items-center">
          <span className="text-body text-ink mr-auto">Delete this cover letter?</span>
          <ConfirmButtons
            act="Delete Letter"
            busy={busy}
            onKeep={() => setAsking(false)}
            onAct={() => void remove()}
          />
        </DialogFooter>
      ) : editing ? (
        <DialogFooter>
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => {
              setEditing(false);
              setName(letter.name);
              setText(letter.text);
              setError(null);
            }}
          >
            Cancel
          </Button>
          <Button disabled={busy} onClick={() => void save()}>
            {busy ? "Saving…" : "Save"}
          </Button>
        </DialogFooter>
      ) : (
        <div className="flex flex-col gap-3">
          {downloads.length > 0 && (
            <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Download">
              <FileArrowDownIcon aria-hidden className="text-ink-meta size-4" />
              {downloads.map((option) => (
                <Button
                  key={option.format}
                  variant="secondary"
                  size="sm"
                  disabled={busy}
                  onClick={() => void download(option.format)}
                >
                  {option.label}
                </Button>
              ))}
            </div>
          )}
          <DialogFooter>
            <Button variant="secondary" disabled={busy} onClick={() => setAsking(true)}>
              Delete
            </Button>
            {ready && (
              <>
                <Button variant="secondary" onClick={() => void copy()}>
                  <CopySimpleIcon aria-hidden />
                  Copy
                </Button>
                {!letter.is_default && (
                  <Button variant="secondary" disabled={busy} onClick={() => void makeDefault()}>
                    <StarIcon aria-hidden />
                    Set as Default
                  </Button>
                )}
              </>
            )}
            {letter.status !== "pending" && <Button onClick={() => setEditing(true)}>Edit</Button>}
          </DialogFooter>
        </div>
      )}
    </>
  );
}
