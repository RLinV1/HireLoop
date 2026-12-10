"use client";

import { useState } from "react";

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
import { TextField } from "@/components/ui/text-field";
import { createLetter } from "@/lib/letter-actions";
import type { Letter } from "@/lib/letters";

import { LETTER_TEXT_BOX } from "./letter-dialog";

/** New Letter: a name and text the user types or pastes, kept as "Your Own". */
export function NewLetterDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (letter: Letter) => void;
}) {
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    setBusy(true);
    setError(null);
    const { data, error } = await createLetter({ name: name.trim(), text });
    setBusy(false);
    if (!data) return setError(error);
    setName("");
    setText("");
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
          <DialogTitle>New Cover Letter</DialogTitle>
          <DialogDescription>Type or paste a letter you wrote.</DialogDescription>
        </DialogHeader>
        <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-0.5">
          <TextField
            id="new-letter-name"
            label="Name"
            required
            maxLength={120}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
          <div className="flex flex-col gap-1">
            <label htmlFor="new-letter-text" className="text-label text-ink-muted">
              Letter
            </label>
            <GrowTextarea
              id="new-letter-text"
              value={text}
              placeholder="Dear Hiring Team,"
              onChange={(event) => setText(event.target.value)}
              className={LETTER_TEXT_BOX}
            />
          </div>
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
          <Button disabled={busy || !name.trim() || !text.trim()} onClick={() => void save()}>
            {busy ? "Saving…" : "Save Letter"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
