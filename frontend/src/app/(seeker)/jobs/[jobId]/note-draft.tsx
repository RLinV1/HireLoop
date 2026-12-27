"use client";

import { useState } from "react";

import { ClaimsNotice } from "@/components/claims-notice";
import { GrowTextarea } from "@/components/grow-textarea";
import { PencilIcon } from "@/components/icons";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Button } from "@/components/ui/button";
import { FIELD_CONTROL } from "@/components/ui/text-field";
import { cn } from "@/lib/cn";
import { stillSaid, type Claim } from "@/lib/claims";
import { draftConnectionNote } from "@/lib/connection-actions";
import type { ConnectionKind, ConnectionsTarget } from "@/lib/connections";

/** Draft a Note opens a popup with the note to edit and copy. Nothing is sent. */
export function NoteDraft({
  target,
  kind,
  name,
  school,
}: {
  target: ConnectionsTarget;
  kind: ConnectionKind;
  name: string | null;
  school: string | null;
}) {
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function draft() {
    setBusy(true);
    setError(null);
    const result = await draftConnectionNote({ kind, target, name, school });
    setBusy(false);
    if (result.error != null) return setError(result.error);
    setClaims(result.claims);
    setNote(result.note);
  }

  async function copy() {
    if (note == null) return;
    setError(null);
    try {
      await navigator.clipboard.writeText(note);
      setCopied(true);
    } catch {
      setError("Couldn't copy. Select the note and copy it yourself.");
    }
  }

  function open() {
    setShown(true);
    if (note == null && !busy) void draft();
  }

  return (
    <>
      <Button variant="ghost" size="inline" onClick={open}>
        <PencilIcon />
        {note == null ? "Draft a Note" : "Open Your Note"}
        {name && <span className="sr-only"> to {name}</span>}
      </Button>
      <Dialog open={shown} onOpenChange={setShown}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{name ? `Note to ${name}` : "Draft a Note"}</DialogTitle>
            <DialogDescription>
              Fill in anything in [brackets], then copy it and send it yourself.
            </DialogDescription>
          </DialogHeader>
          {note != null ? (
            <>
              <GrowTextarea
                aria-label="Your note"
                value={note}
                onChange={(event) => {
                  setNote(event.target.value);
                  setCopied(false);
                }}
                className={cn(
                  FIELD_CONTROL,
                  "field-sizing-content max-h-[50dvh] min-h-48 px-3.5 py-2.5",
                )}
              />
              <ClaimsNotice claims={stillSaid(claims, note)} />
            </>
          ) : (
            busy && (
              <p role="status" className="text-body text-ink-meta motion-safe:animate-pulse">
                Writing a note from your experience…
              </p>
            )
          )}
          {error && (
            <p role="alert" className="text-danger text-body">
              {error}
            </p>
          )}
          <DialogFooter>
            {note != null ? (
              <Button onClick={() => void copy()}>{copied ? "Copied" : "Copy Note"}</Button>
            ) : (
              !busy && <Button onClick={() => void draft()}>Try Again</Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
