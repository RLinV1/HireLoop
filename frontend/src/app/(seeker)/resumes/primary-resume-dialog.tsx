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
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{primary ? "Review Personal Info" : "Make Resume Primary"}</DialogTitle>
          <DialogDescription className="break-words">
            Review the personal info from {name} before applying it.
          </DialogDescription>
        </DialogHeader>
        {changes === null && !error && <p role="status">Checking personal info…</p>}
        {changes?.length === 0 && <p>No personal info changes.</p>}
        {changes && changes.length > 0 && (
          <dl className="divide-border-subtle max-h-[45dvh] divide-y overflow-y-auto">
            {changes.map((change) => (
              <div key={change.field} className="space-y-1 py-2">
                <dt className="text-body font-medium">
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={!skipped.has(change.field)}
                      disabled={saving}
                      onChange={(event) => {
                        const next = new Set(skipped);
                        if (event.target.checked) next.delete(change.field);
                        else next.add(change.field);
                        setSkipped(next);
                      }}
                    />
                    {LABELS[change.field] ?? change.field}
                  </label>
                </dt>
                <dd className="text-note text-ink-muted break-words">
                  Current · {change.current ?? "Empty"}
                </dd>
                <dd className="text-body break-words">From resume · {change.value}</dd>
              </div>
            ))}
          </dl>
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
