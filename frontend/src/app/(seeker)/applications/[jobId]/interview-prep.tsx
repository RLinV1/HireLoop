"use client";

import Link from "@/components/intent-link";
import { useState, useTransition, type ReactNode } from "react";

import { Points, Section } from "@/components/ui/section";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { LoadFailed } from "@/components/ui/load-failed";
import {
  getInterviewPrep,
  writeInterviewPrep,
  type InterviewPrepState,
  type PrepStory,
} from "@/lib/interview-prep-actions";

import { LocalDate } from "../../local-time";

export function InterviewPrepTab({
  jobId,
  company,
  initial,
  children,
}: {
  jobId: string;
  company: string;
  initial: InterviewPrepState | null;
  children?: ReactNode;
}) {
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function load(read: typeof getInterviewPrep) {
    setError(null);
    start(async () => {
      const { data, error } = await read(jobId);
      if (data) setState(data);
      else setError(error);
    });
  }

  if (!state) {
    return (
      <LoadFailed
        title="Your Interview Prep Isn't Loading Right Now"
        onRetry={() => load(getInterviewPrep)}
      >
        {error ?? "We couldn't reach it. Try again in a few minutes."}
      </LoadFailed>
    );
  }
  const { prep, writer } = state;

  return (
    <>
      <Card padding="lg" className="mt-6 flex flex-col items-start gap-3">
        <p className="text-body text-ink">
          {prep
            ? "Likely questions, each with the experiences of yours that answer it."
            : "Get likely questions from this job's posting, each with the experiences of yours that answer it."}{" "}
          The stories are your own words from Experiences.
        </p>
        {prep && (
          <p className="text-note text-ink-meta">
            Written by AI on <LocalDate at={prep.written_at} />. The real questions may differ.
          </p>
        )}
        {writer === "claude" && (
          <p className="text-body text-ink">
            Your Claude or ChatGPT writes this. Tell it: &ldquo;Prepare me for my HireLoop interview
            at {company}.&rdquo; Then press Check Again. You can connect it in{" "}
            <Link href="/settings/ai" className="text-brand hover:text-brand-hover underline">
              Settings
            </Link>
            .
          </p>
        )}
        <Button
          variant={prep ? "secondary" : "default"}
          disabled={pending}
          onClick={() => load(writer === "claude" ? getInterviewPrep : writeInterviewPrep)}
        >
          {writer === "claude"
            ? pending
              ? "Checking..."
              : "Check Again"
            : pending
              ? "Writing..."
              : prep
                ? "Write Again"
                : "Write Interview Prep"}
        </Button>
        {error && (
          <p role="alert" className="text-body text-danger">
            {error}
          </p>
        )}
      </Card>

      {prep && (
        <Section title="Likely Questions">
          <ol className="mt-3 flex flex-col gap-3">
            {prep.questions.map(({ question, quote, stories }) => (
              <li key={question}>
                <Card padding="lg">
                  <h3 className="text-body text-ink font-semibold">{question}</h3>
                  {quote && (
                    <p className="text-note text-ink-meta mt-1">
                      From the posting: &ldquo;{quote}&rdquo;
                    </p>
                  )}
                  {stories.length > 0 ? (
                    stories.map((story) => <Story key={story.entry_id} story={story} />)
                  ) : (
                    <p className="text-body text-ink-meta mt-3">
                      None of your experiences answers this. Think of an example before the
                      interview.
                    </p>
                  )}
                </Card>
              </li>
            ))}
          </ol>
        </Section>
      )}

      {children}

      {prep && prep.ask.length > 0 && (
        <Section title="Questions to Ask Them">
          <Points items={prep.ask} marker />
        </Section>
      )}
    </>
  );
}

function Story({ story }: { story: PrepStory }) {
  return (
    <div className="mt-3">
      <Link
        href={`/experiences#entry-${encodeURIComponent(story.entry_id)}`}
        className="text-label text-brand hover:text-brand-hover font-semibold underline"
      >
        {story.organization ? `${story.title} at ${story.organization}` : story.title}
      </Link>
      {story.bullets.length > 0 && <Points items={story.bullets} marker />}
    </div>
  );
}
