"use client";

import { useState, useTransition } from "react";

import { Avatar } from "@/components/avatar";
import Link from "@/components/intent-link";
import { Badge } from "@/components/ui/badge";
import { Button, buttonClasses } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { approveRequest, declineRequest } from "@/lib/admin-account-actions";
import {
  adminHref,
  WAITLIST_STATUSES,
  type WaitlistEntry,
  type WaitlistPage,
  type WaitlistStatus,
} from "@/lib/admin-accounts";

import { LocalDate } from "../local-time";

const LABEL = {
  waiting: "Waiting",
  approved: "Approved",
  declined: "Declined",
  unconfirmed: "Unconfirmed",
} as const;
const EMPTY = {
  waiting: "No one is waiting.",
  approved: "Everyone you approved has signed up.",
  declined: "You have declined no one.",
  unconfirmed: "Everyone who asked has confirmed their email.",
} as const;

export function Waitlist({
  entries,
  counts,
  status,
}: Pick<WaitlistPage, "entries" | "counts"> & { status: WaitlistStatus }) {
  return (
    <>
      <nav aria-label="Waitlist Requests" className="mb-3 flex flex-wrap gap-2">
        {WAITLIST_STATUSES.map((option) => (
          <Link
            key={option}
            href={adminHref({ tab: "waitlist", status: option })}
            aria-current={option === status ? "page" : undefined}
            className={buttonClasses({
              variant: option === status ? "default" : "secondary",
              size: "sm",
            })}
          >
            {LABEL[option]} {counts[option]}
          </Link>
        ))}
      </nav>
      {status === "unconfirmed" && entries.length > 0 && (
        <p className="text-note text-ink-meta mb-3">
          These people haven&apos;t confirmed their email yet, so anyone could have typed it.
          Requests are cleared after 7 days.
        </p>
      )}
      {entries.length === 0 ? (
        <p className="text-body text-ink-meta py-10 text-center">{EMPTY[status]}</p>
      ) : (
        <ul className="border-border-surface bg-panel divide-border-subtle rounded-card divide-y border">
          {entries.map((entry) => (
            <Request key={entry.id} entry={entry} />
          ))}
        </ul>
      )}
    </>
  );
}

function Request({ entry }: { entry: WaitlistEntry }) {
  const [busy, start] = useTransition();
  const [pressed, setPressed] = useState<"approve" | "decline" | null>(null);
  const toast = useToast();

  function decide(act: "approve" | "decline") {
    setPressed(act);
    start(async () => {
      const answer = await (act === "approve" ? approveRequest : declineRequest)(entry.id);
      toast.show({ message: answer.error ?? outcome(act, answer.data) });
    });
  }

  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
      <Avatar name={entry.email} className="text-meta size-7" />
      <div className="min-w-0 flex-1 basis-60">
        <p className="flex flex-wrap items-baseline gap-x-2">
          <span className="text-label text-ink font-medium break-all">{entry.email}</span>
          <span className="text-note text-ink-meta">
            <LocalDate at={entry.created_at} />
          </span>
        </p>
        <p className="text-label text-ink-muted max-h-40 overflow-y-auto font-normal break-words whitespace-pre-line">
          {entry.reason}
        </p>
      </div>
      <div className="ml-auto flex items-center gap-2">
        {entry.status === "approved" && (
          <Badge variant="status" tone={entry.emailed_at ? "positive" : "warning"}>
            {entry.emailed_at ? "Email Sent" : "Email Not Sent"}
          </Badge>
        )}
        {entry.status !== "declined" && (
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => decide("decline")}>
            {busy && pressed === "decline"
              ? "Removing…"
              : entry.status === "unconfirmed"
                ? "Remove"
                : "Decline"}
          </Button>
        )}
        <Button
          variant={entry.status === "approved" ? "secondary" : "default"}
          size="sm"
          disabled={busy}
          onClick={() => decide("approve")}
        >
          {entry.status === "approved"
            ? busy && pressed === "approve"
              ? "Sending…"
              : "Send Again"
            : busy && pressed === "approve"
              ? "Approving…"
              : "Approve"}
        </Button>
      </div>
    </li>
  );
}

function outcome(act: "approve" | "decline", entry: WaitlistEntry): string {
  if (act === "decline") return `${entry.email} was taken off the waitlist.`;
  return entry.emailed_at
    ? `${entry.email} can sign up now. We emailed them the link.`
    : `${entry.email} can sign up now, but the email didn't send. Try Send Again under Approved.`;
}
