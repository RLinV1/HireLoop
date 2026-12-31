"use client";

import { useRef } from "react";

import { SECTIONS } from "@/app/(seeker)/experiences/sections";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Badge } from "@/components/ui/badge";
import { Button, ButtonLink } from "@/components/ui/button";
import type { ChangedField, EntryChange, ImportChanges } from "@/lib/bank-actions";

const KINDS = [
  { kind: "added", label: "Added" },
  { kind: "updated", label: "Updated" },
  { kind: "removed", label: "Removed" },
] as const;

const FIELD_LABELS: Record<ChangedField, string> = {
  title: "Title",
  organization: "Organization",
  location: "Location",
  dates: "Dates",
  degree: "Degree",
  field_of_study: "Field of study",
  gpa: "GPA",
  coursework: "Coursework",
  honors: "Honors",
  tools: "Tools",
  issuer: "Issuer",
  link: "Link",
};

function sectionLabel(entry: EntryChange) {
  return entry.section_name ?? SECTIONS.find((s) => s.id === entry.section)?.label ?? "Other";
}

function BeforeAfter({
  label,
  before,
  after,
}: {
  label: string;
  before: string | null;
  after: string | null;
}) {
  return (
    <li className="text-note min-w-0 break-words">
      <span className="text-ink font-medium">
        {before === null ? `${label} added` : after === null ? `${label} removed` : label}
      </span>
      {before !== null && (
        <span className="text-ink-meta block">
          <span className="font-medium">Before:</span> <del className="no-underline">{before}</del>
        </span>
      )}
      {after !== null && (
        <span className="text-ink block">
          <span className="font-medium">{before === null ? "New:" : "After:"}</span>{" "}
          <ins className="no-underline">{after}</ins>
        </span>
      )}
    </li>
  );
}

export function ExperienceChanges({ changes }: { changes: ImportChanges }) {
  const kept = changes.entries.some((entry) => entry.kept);
  const skills = [
    { label: "Added", names: changes.skills_added },
    { label: "Removed", names: changes.skills_removed },
  ].filter((group) => group.names.length > 0);

  return (
    <div className="flex flex-col gap-5">
      {KINDS.map(({ kind, label }) => {
        const entries = changes.entries.filter((entry) => entry.kind === kind);
        if (!entries.length) return null;
        return (
          <section key={kind} aria-label={`${label} entries`}>
            <h3 className="text-subtitle text-ink">
              {label} ({entries.length})
            </h3>
            <ul className="divide-border-subtle divide-y">
              {entries.map((entry, index) => (
                <li key={index} className="py-2.5">
                  <p className="text-body text-ink flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="min-w-0 break-words">
                      <span className="font-medium">{entry.title}</span>
                      {entry.organization && ` · ${entry.organization}`}
                    </span>
                    <Badge variant="tag" tone="inert">
                      {sectionLabel(entry)}
                    </Badge>
                  </p>
                  {(entry.fields.length > 0 || entry.bullets.length > 0) && (
                    <ul className="mt-1.5 flex flex-col gap-2">
                      {entry.fields.map((change) => (
                        <BeforeAfter
                          key={change.field}
                          label={FIELD_LABELS[change.field] ?? change.field}
                          before={change.before}
                          after={change.after}
                        />
                      ))}
                      {entry.bullets.map((change, at) => (
                        <BeforeAfter
                          key={`bullet-${at}`}
                          label="Bullet"
                          before={change.before}
                          after={change.after}
                        />
                      ))}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {skills.length > 0 && (
        <section aria-label="Skills">
          <h3 className="text-subtitle text-ink">Skills</h3>
          {skills.map((group) => (
            <p key={group.label} className="text-body text-ink mt-1 break-words">
              <span className="font-medium">{group.label}:</span> {group.names.join(", ")}
            </p>
          ))}
        </section>
      )}
      {kept && (
        <p className="text-note text-ink-meta">
          The earlier version of each updated entry stays with the resume it came from.
        </p>
      )}
    </div>
  );
}

export function ExperienceChangesDialog({
  changes,
  name,
  resumeId,
  onClose,
}: {
  changes: ImportChanges;
  name: string;
  resumeId?: string;
  onClose: () => void;
}) {
  const popup = useRef<HTMLDivElement>(null);
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent ref={popup} initialFocus={popup} className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>What Changed in Your Experiences</DialogTitle>
          <DialogDescription className="break-words">
            HireLoop read {name} and saved these changes.
          </DialogDescription>
        </DialogHeader>
        <div
          className="-mx-2 max-h-[60dvh] overflow-y-auto overscroll-none px-2 py-1"
          tabIndex={0}
          role="group"
          aria-label="Changes"
        >
          <ExperienceChanges changes={changes} />
        </div>
        <DialogFooter>
          {resumeId && (
            <ButtonLink
              variant="secondary"
              href={`/experiences?resume=${encodeURIComponent(resumeId)}`}
            >
              View Experiences
            </ButtonLink>
          )}
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
