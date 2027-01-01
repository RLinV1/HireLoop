import { Suspense } from "react";

import { SparkleIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { SectionHeading } from "@/components/ui/section-heading";
import { getCalendarStatus } from "@/lib/calendar-actions";
import { claudeConnectorLink } from "@/lib/claude-connector";
import { getClaudeConnected } from "@/lib/connector-actions";
import { getGmailStatus } from "@/lib/gmail-actions";

import { SettingRow } from "../setting-row";
import { CalendarCard } from "./calendar-card";
import { ClaudeButton } from "./claude-button";
import { GmailCard } from "./gmail-card";
import { LinkedInConnections } from "./linkedin-connections";

/**
 * Integrations (KAN-413, docs/email_tracker.md, "Where it lives"): the apps
 * a student connects, after Claude's connectors list. One row per app,
 * drawn as Sign-In & Security draws its sign-in methods (../setting-row):
 * the app's own logo, its name, one line on what it does, and Connect, or
 * Disconnect once connected. Google Calendar (./calendar-card.tsx) says Not
 * Set Up where the operator has it off.
 *
 * Gmail comes first (./gmail-card.tsx). Claude (KAN-571; it sat in Sign-In &
 * Security's Connected Apps, so a student had two places to look):
 * whether the student's Claude is signed in to HireLoop through the
 * connector, with Disconnect, which revokes its access server-side at once
 * (removing the connector in Claude alone leaves HireLoop's tokens alive), or
 * Add to Claude when it isn't. A failed read says so and offers neither.
 */
export async function IntegrationsSection() {
  const [claude, { status: gmail }, { data: calendar }] = await Promise.all([
    getClaudeConnected(),
    getGmailStatus(),
    getCalendarStatus(),
  ]);

  return (
    <>
      <Card as="section" aria-labelledby="integrations" className="flex flex-col gap-4">
        <div>
          <SectionHeading as="h3" id="integrations">
            Integrations
          </SectionHeading>
          <p className="text-note text-ink-meta mt-1">Connect the apps that work with HireLoop.</p>
        </div>
        <div>
          <Suspense fallback={null}>
            <GmailCard initial={gmail} />
          </Suspense>
          <ul className="divide-border-subtle flex flex-col divide-y pt-3">
            <SettingRow
              Icon={SparkleIcon}
              label="Claude"
              value={
                claude.added == null ? (
                  (claude.error ?? "Couldn't check.")
                ) : claude.added ? (
                  <Badge tone="positive">Connected</Badge>
                ) : (
                  "Your Claude writes your written answers once you add HireLoop to it"
                )
              }
            >
              {claude.added != null && (
                <ClaudeButton connected={claude.added} claudeLink={claudeConnectorLink()} />
              )}
            </SettingRow>
          </ul>
          <div className="border-border-subtle mt-3 border-t pt-3">
            <Suspense fallback={null}>
              <CalendarCard initial={calendar} />
            </Suspense>
          </div>
        </div>
      </Card>
      <LinkedInConnections />
    </>
  );
}
