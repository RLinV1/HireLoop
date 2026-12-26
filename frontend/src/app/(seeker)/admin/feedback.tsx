"use client";

import { useTransition } from "react";

import { Avatar } from "@/components/avatar";
import Link from "@/components/intent-link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { markFeedback } from "@/lib/admin-account-actions";
import {
  adminHref,
  FEEDBACK_SHOWN,
  type FeedbackEntry,
  type FeedbackPage,
  type FeedbackShown,
} from "@/lib/admin-accounts";

import { LocalDate } from "../local-time";

const LABEL = { new: "New", done: "Done" } as const;
const KIND = { problem: "Problem", idea: "Idea", other: "Other" } as const;
const TONE = { problem: "danger", idea: "brand", other: "inert" } as const;

export function FeedbackList({
  entries,
  counts,
  show,
}: Pick<FeedbackPage, "entries" | "counts"> & { show: FeedbackShown }) {
  return (
    <>
      <nav aria-label="Feedback" className="mb-3 flex flex-wrap gap-2">
        {FEEDBACK_SHOWN.map((option) => (
          <Link
            key={option}
            href={adminHref({ tab: "feedback", show: option })}
            aria-current={option === show ? "page" : undefined}
            className={buttonClasses({
              variant: option === show ? "default" : "secondary",
              size: "sm",
            })}
          >
            {LABEL[option]} {counts[option]}
          </Link>
        ))}
      </nav>
      {entries.length === 0 ? (
        <p className="text-body text-ink-meta py-10 text-center">
          {show === "new" ? "No new feedback." : "Nothing is marked done yet."}
        </p>
      ) : (
        <ul className="border-border-surface bg-panel divide-border-subtle rounded-card divide-y border">
          {entries.map((entry) => (
            <Entry key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
    </>
  );
}

function Entry({ entry }: { entry: FeedbackEntry }) {
  const [busy, start] = useTransition();
  const toast = useToast();

  function mark() {
    start(async () => {
      const { error } = await markFeedback(entry.id, !entry.done);
      toast.show({ message: error ?? (entry.done ? "Moved back to New." : "Marked done.") });
    });
  }

  return (
    <li className="flex flex-wrap items-start gap-x-3 gap-y-2 px-4 py-3">
      <Avatar name={entry.full_name} className="text-meta size-7" />
      <div className="min-w-0 flex-1 basis-60">
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="text-label text-ink font-medium">{entry.full_name}</span>
          <Badge variant="tag" tone={TONE[entry.kind]}>
            {KIND[entry.kind]}
          </Badge>
          <span className="text-note text-ink-meta break-all">{entry.email}</span>
          <span className="text-note text-ink-meta">
            <LocalDate at={entry.created_at} />
          </span>
        </p>
        <p className="text-body text-ink-muted mt-1 max-h-60 overflow-y-auto break-words whitespace-pre-line">
          {entry.message}
        </p>
      </div>
      <Button variant="secondary" size="sm" disabled={busy} onClick={mark} className="ml-auto">
        {entry.done ? "Move to New" : "Mark Done"}
      </Button>
    </li>
  );
}
