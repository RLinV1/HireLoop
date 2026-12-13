"use client";

import { useState } from "react";

import { GrowTextarea } from "@/components/grow-textarea";
import { ExternalLinkIcon, LinkedInIcon, MailIcon, UserIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { draftConnectionNote } from "@/lib/connection-actions";
import {
  mailHref,
  noteTarget,
  searchHref,
  type ConnectionKind,
  type Connections,
} from "@/lib/connections";

/**
 * Possible Connections, on a job's Company tab (docs/connections.md): the
 * people the posting names, then people searches (recruiters, the hiring
 * team, people in this role, alumni of the user's schools) that open in the
 * user's own browser. HireLoop builds each search's address and never reads
 * the page. A signed-in seeker can draft a short first note for any of them;
 * they copy it and send it themselves.
 */
export function ConnectionsSection({
  jobId,
  connections,
  canDraft,
}: {
  jobId: string;
  connections: Connections | null;
  /** A signed-in seeker: only they have an experience bank to write from. */
  canDraft: boolean;
}) {
  if (!connections || (connections.contacts.length === 0 && connections.searches.length === 0)) {
    return null;
  }
  return (
    <section aria-labelledby="connections-title" className="mt-8">
      <h3 id="connections-title" className="text-label text-ink">
        Possible Connections
      </h3>
      <p className="text-body text-ink-meta mt-1">
        People you could reach out to about this job. Searches open in your own browser; HireLoop
        never messages anyone.
      </p>
      {connections.contacts.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3" aria-label="Named in the posting">
          {connections.contacts.map((contact) => {
            const mail = mailHref(contact.email);
            return (
              <li key={`${contact.role}-${contact.name}-${contact.email}`} className="text-body">
                <div className="flex flex-wrap items-center gap-2">
                  <UserIcon className="text-ink-meta size-4" />
                  <span className="text-ink font-medium">{contact.name ?? contact.role}</span>
                  {contact.name && <span className="text-ink-meta">{contact.role}</span>}
                  {mail && (
                    <a
                      href={mail}
                      className="text-brand hover:text-brand-hover inline-flex items-center gap-1"
                    >
                      <MailIcon className="size-4" />
                      {contact.email}
                    </a>
                  )}
                  <span className="text-ink-meta">· Named in the posting</span>
                </div>
                {canDraft && (
                  <NoteDraft jobId={jobId} kind="recruiter" name={contact.name} school={null} />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {connections.searches.length > 0 && (
        <ul className="mt-3 flex flex-col gap-3" aria-label="People searches">
          {connections.searches.map((link) => {
            const href = searchHref(link.url);
            if (!href) return null;
            const target = noteTarget(link);
            return (
              <li key={link.url} className="text-body">
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-brand hover:text-brand-hover inline-flex items-center gap-1 font-medium"
                >
                  {link.kind === "company" ? null : <LinkedInIcon className="size-4" />}
                  {link.label}
                  <ExternalLinkIcon className="size-4" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                <p className="text-ink-meta">{link.why}</p>
                {canDraft && link.kind !== "company" && (
                  <NoteDraft jobId={jobId} kind={target.kind} name={null} school={target.school} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Draft a Note, then the note to edit and copy. Nothing is sent. */
function NoteDraft({
  jobId,
  kind,
  name,
  school,
}: {
  jobId: string;
  kind: ConnectionKind;
  name: string | null;
  school: string | null;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function draft() {
    setBusy(true);
    setError(null);
    const result = await draftConnectionNote({ kind, jobId, name, school });
    setBusy(false);
    if (result.error != null) return setError(result.error);
    setNote(result.note);
  }

  async function copy() {
    if (note == null) return;
    try {
      await navigator.clipboard.writeText(note);
      setCopied(true);
    } catch {
      setError("Couldn't copy. Select the note and copy it yourself.");
    }
  }

  if (note == null) {
    return (
      <div className="mt-1">
        <Button variant="ghost" size="sm" disabled={busy} onClick={() => void draft()}>
          {busy ? "Drafting…" : "Draft a note"}
        </Button>
        {error && <p className="text-danger text-body mt-1">{error}</p>}
      </div>
    );
  }
  return (
    <div className="mt-2 flex flex-col gap-2">
      <GrowTextarea
        aria-label="Your note"
        value={note}
        onChange={(event) => {
          setNote(event.target.value);
          setCopied(false);
        }}
        className="border-border-surface rounded-control text-body bg-panel w-full border p-2"
      />
      <div className="flex items-center gap-2">
        <Button variant="secondary" size="sm" onClick={() => void copy()}>
          {copied ? "Copied" : "Copy"}
        </Button>
        <span className="text-ink-meta text-body">
          Fill in anything in [brackets], then send it yourself.
        </span>
      </div>
      {error && <p className="text-danger text-body">{error}</p>}
    </div>
  );
}
