"use client";

import { useState, useTransition, type FormEvent } from "react";

import {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { TextAreaField } from "@/components/text-area-field";
import { Button } from "@/components/ui/button";
import { SegmentedToggle } from "@/components/ui/segmented-control";
import { FEEDBACK_MAX, feedbackSent } from "@/lib/admin-accounts";
import { API_UNREACHABLE } from "@/lib/api-answer";
import { sendFeedback } from "@/lib/feedback-actions";

const HINT: Record<string, string> = {
  problem: "What did you do, and what happened? Name the page or the job site.",
  idea: "What would make HireLoop better for you?",
  other: "Anything else you want to tell us.",
};

export function FeedbackDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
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

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      onOpenChangeComplete={(shown) => {
        if (!shown) setSent(false);
      }}
    >
      <DialogContent className="sm:max-w-xl">
        {sent ? (
          <>
            <DialogHeader>
              <DialogTitle>Thank You</DialogTitle>
              <DialogDescription role="status">
                Your feedback was sent to the admins.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setSent(false)}>
                Send More
              </Button>
              <DialogClose render={<Button autoFocus>Close</Button>} />
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={submit} noValidate className="flex min-h-0 flex-col gap-4">
            <DialogHeader>
              <DialogTitle>Send Feedback</DialogTitle>
              <DialogDescription>The admins see your name and email with it.</DialogDescription>
            </DialogHeader>
            <DialogBody>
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
            </DialogBody>
            <DialogFooter>
              <Button type="submit" disabled={busy}>
                {busy ? "Sending…" : "Send Feedback"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
