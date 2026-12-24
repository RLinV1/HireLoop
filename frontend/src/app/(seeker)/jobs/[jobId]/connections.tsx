"use client";

import { useState } from "react";

import { ClaimsNotice } from "@/components/claims-notice";
import { GrowTextarea } from "@/components/grow-textarea";
import { ExternalLinkIcon, LinkedInIcon, MailIcon, UserIcon } from "@/components/icons";
import IntentLink from "@/components/intent-link";
import { Button } from "@/components/ui/button";
import { SectionHeading } from "@/components/ui/section-heading";
import { stillSaid, type Claim } from "@/lib/claims";
import { draftConnectionNote, searchConnectionPeople } from "@/lib/connection-actions";
import {
  mailHref,
  noteTarget,
  searchHref,
  sourceHref,
  type ConnectionKind,
  hasConnections,
  type Connections,
  type ConnectionsTarget,
  type FoundPerson,
} from "@/lib/connections";

import { PeopleYouKnow } from "./people-you-know";

/**
 * Possible Connections (docs/connections.md), on the job's page, the
 * application's own page and the company's page. It lists the
 * people the posting names, then people searches (recruiters, the hiring
 * team, people in this role, alumni of the user's schools) that open in the
 * user's own browser. HireLoop builds each search's address and never reads
 * the page. A signed-in seeker can draft a short first note for any of them;
 * they copy it and send it themselves.
 */
export function ConnectionsSection({
  target: about,
  connections,
  canDraft,
  heading = "h3",
  className = "mt-8",
}: {
  target: ConnectionsTarget;
  connections: Connections | null;
  heading?: "h2" | "h3";
  className?: string;
  /** A signed-in seeker: only they have an experience bank to write from. */
  canDraft: boolean;
}) {
  if (!connections || !hasConnections(connections)) {
    return null;
  }
  return (
    <section aria-labelledby="connections-title" className={className}>
      {heading === "h2" ? (
        <SectionHeading id="connections-title">Possible Connections</SectionHeading>
      ) : (
        <h3 id="connections-title" className="text-label text-ink">
          Possible Connections
        </h3>
      )}
      <p className="text-body text-ink-meta mt-1">
        People you could reach out to about {"jobId" in about ? "this job" : "working here"}.
        Searches open in your own browser; HireLoop never messages anyone.
      </p>
      <PeopleYouKnow
        company={connections.company}
        people={connections.known}
        total={connections.known_total}
        heading={heading === "h2" ? "h3" : "h4"}
      />
      {connections.can_import && (
        <p className="text-body mt-2">
          <IntentLink
            href="/settings/integrations"
            className="text-brand hover:text-brand-hover underline underline-offset-2"
          >
            Import your LinkedIn connections
          </IntentLink>{" "}
          <span className="text-ink-meta">to see who you know here.</span>
        </p>
      )}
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
                  {contact.job_id && contact.job_title ? (
                    <span className="text-ink-meta">
                      · Named in{" "}
                      <IntentLink
                        href={`/jobs/${encodeURIComponent(contact.job_id)}`}
                        className="text-brand hover:text-brand-hover underline underline-offset-2"
                      >
                        {contact.job_title}
                      </IntentLink>
                    </span>
                  ) : (
                    <span className="text-ink-meta">· Named in the posting</span>
                  )}
                </div>
                {canDraft && (
                  <NoteDraft target={about} kind="recruiter" name={contact.name} school={null} />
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
                  <NoteDraft target={about} kind={target.kind} name={null} school={target.school} />
                )}
              </li>
            );
          })}
        </ul>
      )}
      {canDraft && connections.web_search && <WebSearch target={about} />}
    </section>
  );
}

/** Search the Web for People, then the people found with their sources.
 *  Only when a live web search model is set; nothing is stored. */
function WebSearch({ target }: { target: ConnectionsTarget }) {
  const [busy, setBusy] = useState(false);
  const [people, setPeople] = useState<FoundPerson[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function search() {
    setBusy(true);
    setError(null);
    const result = await searchConnectionPeople(target);
    setBusy(false);
    if (result.error != null) return setError(result.error);
    setPeople(result.people);
  }

  if (people == null) {
    return (
      <div className="mt-4">
        <Button variant="secondary" size="sm" disabled={busy} onClick={() => void search()}>
          {busy ? "Searching the web…" : "Search the Web for People"}
        </Button>
        <p className="text-body text-ink-meta mt-1">
          An AI model searches the web for recruiters, the hiring team and alumni at this company.
        </p>
        {error && <p className="text-danger text-body mt-1">{error}</p>}
      </div>
    );
  }
  const shown = people.filter((person) => sourceHref(person.source_url) != null);
  if (shown.length === 0) {
    return (
      <p className="text-body text-ink-meta mt-4">
        The web search found no one it could back with a source.
      </p>
    );
  }
  return (
    <div className="mt-4">
      <p className="text-body text-ink-meta">
        Found by an AI web search. Open each source to check before you reach out.
      </p>
      <ul className="mt-2 flex flex-col gap-3" aria-label="Found on the web">
        {shown.map((person) => {
          const href = sourceHref(person.source_url) as string;
          return (
            <li key={`${person.name}-${href}`} className="text-body">
              <div className="flex flex-wrap items-center gap-2">
                <UserIcon className="text-ink-meta size-4" />
                <span className="text-ink font-medium">{person.name}</span>
                {person.title && <span className="text-ink-meta">{person.title}</span>}
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer nofollow"
                  className="text-brand hover:text-brand-hover inline-flex items-center gap-1"
                >
                  Source: {new URL(href).hostname}
                  <ExternalLinkIcon className="size-4" />
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
              </div>
              {person.why && <p className="text-ink-meta">{person.why}</p>}
              <NoteDraft target={target} kind={person.kind} name={person.name} school={null} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Draft a Note, then the note to edit and copy. Nothing is sent. */
function NoteDraft({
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
      <ClaimsNotice claims={stillSaid(claims, note)} />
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
