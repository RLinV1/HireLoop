"use client";

import { PlusIcon } from "@phosphor-icons/react/ssr";
import { useState } from "react";

import { ChevronDownIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { TextLink } from "@/components/ui/text-link";
import { addSkill, type MissingSkill, type MissingSkills } from "@/lib/bank-actions";
import { cn } from "@/lib/cn";
import { askedIn, readNote } from "@/lib/missing-skills";

export function MissingSkillsCard({
  missing,
  resumeId,
  onAdded,
}: {
  missing: MissingSkills;
  resumeId: string | undefined;
  onAdded: (name: string) => Promise<void>;
}) {
  const [adding, setAdding] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const note = readNote(missing.saved_jobs, missing.read_jobs);
  if (missing.skills.length === 0 && !note) return null;

  async function add(name: string) {
    setAdding(name);
    setError(null);
    const res = await addSkill(name, null, resumeId);
    if (res.data) await onAdded(name);
    else setError(res.error ?? "Your skill didn't save. Try again.");
    setAdding(null);
  }

  return (
    <Card as="section" aria-labelledby="bank-missing-skills">
      <SectionHeading id="bank-missing-skills">Skills Your Saved Jobs Ask For</SectionHeading>
      {missing.skills.length > 0 && (
        <p className="text-body text-ink-muted mt-1">
          These skills are not in your experiences. Add one only if you have really used it.
        </p>
      )}
      {note && <p className="text-note text-ink-meta mt-1">{note}</p>}
      {missing.skills.length > 0 && (
        <ul role="list" className="divide-border-subtle mt-2 flex flex-col divide-y">
          {missing.skills.map((skill) => (
            <SkillRow
              key={skill.name}
              skill={skill}
              read={missing.read_jobs}
              busy={adding !== null}
              onAdd={() => add(skill.name)}
            />
          ))}
        </ul>
      )}
      {error && (
        <p role="alert" className="text-note text-danger mt-2">
          {error}
        </p>
      )}
    </Card>
  );
}

function SkillRow({
  skill,
  read,
  busy,
  onAdd,
}: {
  skill: MissingSkill;
  read: number;
  busy: boolean;
  onAdd: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((was) => !was)}
          className="group/skill focus-visible:ring-brand-ring flex min-w-0 cursor-pointer items-start gap-2 rounded-xs text-left outline-none focus-visible:ring-2"
        >
          <ChevronDownIcon
            className={cn(
              "text-ink-meta group-hover/skill:text-ink mt-1 size-4 shrink-0 transition-[transform,color]",
              !open && "-rotate-90",
            )}
          />
          <span className="min-w-0">
            <span className="text-body text-ink group-hover/skill:text-brand block font-medium break-words transition-colors duration-150">
              {skill.name}
            </span>
            <span className="text-note text-ink-muted block">
              {askedIn(skill.jobs.length, read)}
            </span>
          </span>
        </button>
        <Button
          variant="section"
          disabled={busy}
          aria-label={`Add ${skill.name} to My Experiences`}
          onClick={onAdd}
        >
          <PlusIcon aria-hidden />
          Add to My Experiences
        </Button>
      </div>
      {open && (
        <ul role="list" className="text-body mt-2 flex flex-col gap-1 pl-6">
          {skill.jobs.map((job) => (
            <li key={job.id} className="break-words">
              <TextLink href={`/applications/${encodeURIComponent(job.id)}`}>
                {[job.title, job.company].filter(Boolean).join(" · ")}
              </TextLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
}
