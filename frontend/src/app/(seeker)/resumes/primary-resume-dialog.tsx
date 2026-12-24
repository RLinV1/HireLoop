"use client";

import { useEffect, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Checkbox } from "@/components/shadcn/checkbox";
import { Button } from "@/components/ui/button";
import {
  previewPrimaryResume,
  setPrimaryResume,
  type ResumeProfileChange,
} from "@/lib/resume-actions";

const LABELS: Record<string, string> = {
  full_name: "Full name",
  contact_email: "Contact email",
  phone_number: "Phone number",
  location: "Location",
  linkedin_url: "LinkedIn",
  github_url: "GitHub",
  portfolio_url: "Portfolio",
  other_url: "Other link",
  resume_header_extra: "Additional information",
};

const shown = (value: string) => value.replace(/^https?:\/\/(www\.)?/, "");

export function PrimaryResumeDialog({
  id,
  name,
  primary,
  onClose,
  onSaved,
}: {
  id: string;
  name: string;
  primary: boolean;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const [changes, setChanges] = useState<ResumeProfileChange[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [skipped, setSkipped] = useState<ReadonlySet<string>>(new Set());
  const selected = changes?.filter((change) => !skipped.has(change.field)) ?? [];

  useEffect(() => {
    let live = true;
    void previewPrimaryResume(id).then((result) => {
      if (!live) return;
      setChanges(result.changes);
      setError(result.error);
    });
    return () => {
      live = false;
    };
  }, [id]);

  async function save(accepted: ResumeProfileChange[]) {
    setSaving(true);
    setError(null);
    const result = await setPrimaryResume(id, accepted);
    if (result.error) {
      setError(result.error);
      setSaving(false);
      return;
    }
    onClose();
    await onSaved();
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !saving) onClose();
      }}
    >
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{primary ? "Review Personal Info" : "Make Resume Primary"}</DialogTitle>
          <DialogDescription className="break-words">
            Review the personal info from {name} before applying it.
          </DialogDescription>
        </DialogHeader>
        {changes === null && !error && <p role="status">Checking personal info…</p>}
        {changes?.length === 0 && <p>No personal info changes.</p>}
        {changes && changes.length > 0 && (
          <ul className="divide-border-subtle max-h-[60dvh] divide-y overflow-y-auto">
            {changes.map((change) => (
              <li key={change.field}>
                <label className="flex cursor-pointer items-center gap-3 py-2.5">
                  <Checkbox
                    checked={!skipped.has(change.field)}
                    disabled={saving}
                    onCheckedChange={(on) => {
                      const next = new Set(skipped);
                      if (on === true) next.delete(change.field);
                      else next.add(change.field);
                      setSkipped(next);
                    }}
                  />
                  <span className="grid min-w-0 flex-1 gap-x-4 sm:grid-cols-[9rem_1fr] sm:items-baseline">
                    <span className="text-body text-ink font-medium">
                      {LABELS[change.field] ?? change.field}
                    </span>
                    <span className="text-body text-ink min-w-0 break-words">
                      {shown(change.value)}
                      {change.current && (
                        <span className="text-note text-ink-meta block">
                          Replaces {shown(change.current)}
                        </span>
                      )}
                    </span>
                  </span>
                </label>
              </li>
            ))}
          </ul>
        )}
        {error && (
          <p role="alert" className="text-note text-danger">
            {error}
          </p>
        )}
        <DialogFooter>
          <Button variant="secondary" disabled={saving} onClick={onClose}>
            Cancel
          </Button>
          {!primary && changes !== null && (
            <Button
              variant={changes.length ? "secondary" : "default"}
              disabled={saving}
              onClick={() => void save([])}
            >
              {changes.length ? "Make Primary Only" : "Make Primary"}
            </Button>
          )}
          {changes && changes.length > 0 && (
            <Button disabled={saving || selected.length === 0} onClick={() => void save(selected)}>
              {saving ? "Saving…" : primary ? "Update Personal Info" : "Make Primary & Update"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
