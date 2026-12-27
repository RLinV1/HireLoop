"use client";

import { useState } from "react";

import { BriefcaseIcon, SearchIcon, StudentIcon, UserIcon } from "@/components/icons";
import IntentLink from "@/components/intent-link";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { searchConnectionPeople } from "@/lib/connection-actions";
import {
  sourceHref,
  type Connections,
  type ConnectionsTarget,
  type FoundPerson,
} from "@/lib/connections";

import type { LogoSrc } from "@/lib/job-logo";

import { NoteDraft } from "./note-draft";
import { PEOPLE_GRID, PersonCard } from "./person-card";

const LINK = "text-brand hover:text-brand-hover underline underline-offset-2";

const FACES = [
  { Icon: BriefcaseIcon, colors: "bg-brand-tint text-brand" },
  { Icon: UserIcon, colors: "bg-warning-tint text-warning" },
  { Icon: StudentIcon, colors: "bg-positive-tint text-positive-ink" },
];

export function PeopleToContact({
  target,
  connections,
  logo,
  heading: Heading,
}: {
  target: ConnectionsTarget;
  connections: Connections;
  logo: LogoSrc;
  heading: "h3" | "h4";
}) {
  const [busy, setBusy] = useState(false);
  const [searched, setSearched] = useState<FoundPerson[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const people = (searched ?? connections.found ?? []).filter(
    (person) => sourceHref(person.source_url) != null,
  );
  const prompt = connections.claude_prompt;

  async function search() {
    setBusy(true);
    setError(null);
    setMessage(null);
    const result = await searchConnectionPeople(target);
    setBusy(false);
    if (result.error != null) return setError(result.error);
    if (result.people.length > 0) return setSearched(result.people);
    setMessage("The web search found no one it could back with a source.");
  }

  async function copy() {
    if (!prompt) return;
    setError(null);
    try {
      await navigator.clipboard.writeText(prompt);
      setMessage(
        "Copied. Paste it into your Claude or ChatGPT, then reload this page to see who it saved.",
      );
    } catch {
      setError("Couldn't copy. Allow clipboard access for this site and try again.");
    }
  }

  return (
    <div className="mt-4">
      <Heading className="text-label text-ink">People to Contact</Heading>
      <p className="text-body text-ink-meta mt-1">
        {people.length > 0
          ? "Found by an AI web search. Open each page to check before you reach out."
          : `Find recruiters, the hiring team and alumni at ${connections.company} by name.`}
      </p>
      {people.length === 0 && (
        <div aria-hidden="true" className="mt-3 flex -space-x-3">
          {FACES.map(({ Icon, colors }) => (
            <span
              key={colors}
              className={cn(
                "ring-panel inline-flex size-14 items-center justify-center rounded-full ring-4",
                colors,
                busy && "motion-safe:animate-pulse",
              )}
            >
              <Icon className="size-6" />
            </span>
          ))}
        </div>
      )}
      {people.length > 0 && (
        <ul className={PEOPLE_GRID} aria-label="People to contact">
          {people.map((person) => (
            <PersonCard
              key={`${person.name}-${person.source_url}`}
              name={person.name}
              title={person.title}
              kind={person.kind}
              why={person.why}
              href={sourceHref(person.source_url)}
              company={connections.company}
              logo={logo}
            >
              <NoteDraft target={target} kind={person.kind} name={person.name} school={null} />
            </PersonCard>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {connections.web_search && (
          <Button variant="secondary" size="sm" disabled={busy} onClick={() => void search()}>
            <SearchIcon />
            {busy ? "Searching the Web…" : people.length > 0 ? "Search Again" : "Find People"}
          </Button>
        )}
        {prompt && (
          <Button variant="secondary" size="sm" onClick={() => void copy()}>
            Copy a Prompt for Claude or ChatGPT
          </Button>
        )}
      </div>
      <p className="text-body text-ink-meta mt-2">
        {connections.web_search && "A search can take a minute or two. "}
        <IntentLink href="/settings/ai" className={LINK}>
          {connections.web_search ? "Connect" : "Add your own API key or connect"} Claude or ChatGPT
        </IntentLink>{" "}
        {connections.web_search
          ? "to HireLoop first to use the prompt."
          : "in AI settings first: a key searches from here, the prompt searches from your assistant."}
      </p>
      <p role="status" className="text-body text-ink-meta mt-1 empty:hidden">
        {message}
      </p>
      {error && (
        <p role="alert" className="text-danger text-body mt-1">
          {error}
        </p>
      )}
    </div>
  );
}
