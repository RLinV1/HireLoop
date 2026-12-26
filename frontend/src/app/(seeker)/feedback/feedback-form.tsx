"use client";

import { useState, useTransition, type FormEvent } from "react";

import { TextAreaField } from "@/components/text-area-field";
import { Button, ButtonLink } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SegmentedToggle } from "@/components/ui/segmented-control";
import { FEEDBACK_MAX, feedbackSent } from "@/lib/admin-accounts";
import { API_UNREACHABLE } from "@/lib/api-answer";
import { sendFeedback } from "@/lib/feedback-actions";

const HINT: Record<string, string> = {
  problem: "What did you do, and what happened? Name the page or the job site.",
  idea: "What would make HireLoop better for you?",
  other: "Anything else you want to tell us.",
};

export function FeedbackForm() {
  const [kind, setKind] = useState("problem");
  const [message, setMessage] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, start] = useTransition();

  function submit(event: FormEvent) {
    event.preventDefault();
    const refused = feedbackSent(kind, message);
    setError(refused);
    if (refused) return;
    start(async () => {
      const answer = await sendFeedback(kind, message).catch(() => ({ error: API_UNREACHABLE }));
      setError(answer.error);
      if (answer.error) return;
      setMessage("");
      setSent(true);
    });
  }

  if (sent)
    return (
      <Card as="section" tone="tile" padding="lg">
        <div role="status">
          <h2 className="text-subtitle text-ink">Thank You</h2>
          <p className="text-body text-ink-muted mt-1">Your feedback was sent to the admins.</p>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <ButtonLink href="/home">Back to Home</ButtonLink>
          <Button variant="secondary" onClick={() => setSent(false)}>
            Send More
          </Button>
        </div>
      </Card>
    );

  return (
    <Card as="section" tone="tile" padding="lg">
      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <SegmentedToggle
          label="What Is It About?"
          value={kind}
          onValueChange={setKind}
          options={[
            { value: "problem", label: "Problem" },
            { value: "idea", label: "Idea" },
            { value: "other", label: "Other" },
          ]}
          className="self-start"
        />
        <TextAreaField
          id="feedback-message"
          label="Your Feedback"
          required
          rows={7}
          maxLength={FEEDBACK_MAX}
          hint={HINT[kind]}
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          aria-invalid={error ? true : undefined}
        />
        <p role="alert" className="text-body text-danger empty:hidden">
          {error}
        </p>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button type="submit" disabled={busy}>
            {busy ? "Sending…" : "Send Feedback"}
          </Button>
          <p className="text-note text-ink-meta">The admins see your name and email with it.</p>
        </div>
      </form>
    </Card>
  );
}
