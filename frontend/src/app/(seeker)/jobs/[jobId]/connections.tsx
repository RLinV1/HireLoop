"use client";

import { ExternalLinkIcon, LinkedInIcon, MailIcon, SearchIcon } from "@/components/icons";
import IntentLink from "@/components/intent-link";
import { buttonClasses } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import {
  mailHref,
  noteTarget,
  searchHref,
  hasConnections,
  type Connections,
  type ConnectionsTarget,
} from "@/lib/connections";

import { jobLogo } from "@/lib/job-logo";

import { NoteDraft } from "./note-draft";
import { PeopleToContact } from "./people-to-contact";
import { PeopleYouKnow } from "./people-you-know";
import { PEOPLE_GRID, PersonCard } from "./person-card";

/**
 * Possible Connections (docs/connections.md), on the job's page, the
 * application's own page and the company's page. It lists the people the
 * user knows, the people a web search found (people-to-contact.tsx) and the
 * people the posting names, then, as extras, people searches (recruiters, the hiring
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
  const logo = jobLogo({ logo_url: null, company_domain: connections.company_domain });
  const Sub = heading === "h2" ? "h3" : "h4";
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
        logo={logo}
        people={connections.known}
        total={connections.known_total}
        heading={Sub}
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
      {canDraft && (
        <PeopleToContact target={about} connections={connections} logo={logo} heading={Sub} />
      )}
      {connections.contacts.length > 0 && (
        <>
          <Sub className="text-label text-ink mt-4">Named in the Posting</Sub>
          <ul className={PEOPLE_GRID} aria-label="Named in the posting">
            {connections.contacts.map((contact) => {
              const mail = mailHref(contact.email);
              return (
                <PersonCard
                  key={`${contact.role}-${contact.name}-${contact.email}`}
                  name={contact.name ?? contact.role}
                  title={contact.name ? contact.role : null}
                  email={contact.email}
                  kind="posting"
                  person={contact.name != null}
                  why={
                    contact.job_id && contact.job_title ? (
                      <>
                        Named in{" "}
                        <IntentLink
                          href={`/jobs/${encodeURIComponent(contact.job_id)}`}
                          className="text-brand hover:text-brand-hover underline underline-offset-2"
                        >
                          {contact.job_title}
                        </IntentLink>
                      </>
                    ) : null
                  }
                  company={connections.company}
                  logo={logo}
                >
                  {mail && (
                    <a href={mail} className={buttonClasses({ variant: "ghost", size: "inline" })}>
                      <MailIcon />
                      Email
                      <span className="sr-only"> {contact.email}</span>
                    </a>
                  )}
                  {canDraft && (
                    <NoteDraft target={about} kind="recruiter" name={contact.name} school={null} />
                  )}
                </PersonCard>
              );
            })}
          </ul>
        </>
      )}
      {connections.searches.length > 0 && (
        <>
          <Sub className="text-label text-ink mt-6">More Ways to Look</Sub>
          <ul className={PEOPLE_GRID} aria-label="People searches">
            {connections.searches.map((link) => {
              const href = searchHref(link.url);
              if (!href) return null;
              const target = noteTarget(link);
              return (
                <Card as="li" padding="sm" elevated={false} key={link.url} className="flex gap-3">
                  <span className="bg-inert-tint text-ink-meta rounded-control flex size-10 shrink-0 items-center justify-center">
                    {link.kind === "company" ? (
                      <SearchIcon className="size-5" />
                    ) : (
                      <LinkedInIcon className="size-5" />
                    )}
                  </span>
                  <div className="text-body min-w-0 flex-1">
                    <a
                      href={href}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-brand hover:text-brand-hover font-medium break-words"
                    >
                      {link.label} <ExternalLinkIcon className="inline size-4 align-text-bottom" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                    <p className="text-ink-meta">{link.why}</p>
                    {canDraft && link.kind !== "company" && (
                      <div className="mt-1">
                        <NoteDraft
                          target={about}
                          kind={target.kind}
                          name={null}
                          school={target.school}
                        />
                      </div>
                    )}
                  </div>
                </Card>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
