"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { MailIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { TextLink } from "@/components/ui/text-link";
import { useToast } from "@/components/ui/toast";

import { LocalDate } from "../local-time";
import { acceptUpdate, dismissUpdate } from "./actions";

export type EmailUpdate = {
  id: string;
  jobId: string;
  role: string;
  company: string;
  stage: "Applied" | "Rejected";
  subject: string;
  sender: string | null;
  sentence: string | null;
  at: string;
  messageId: string | null;
};

export function EmailUpdates({ updates }: { updates: EmailUpdate[] }) {
  const router = useRouter();
  const toast = useToast();
  const [settled, setSettled] = useState<string[]>([]);
  const [pending, start] = useTransition();
  const waiting = updates.filter(({ id }) => !settled.includes(id));
  if (waiting.length === 0) return null;

  function settle(id: string, message: string, send: () => Promise<{ error: string | null }>) {
    start(async () => {
      const { error } = await send();
      if (error) {
        toast.show({ message: `Couldn't save that. ${error}` });
        return;
      }
      setSettled((ids) => [...ids, id]);
      toast.show({ message });
      router.refresh();
    });
  }

  return (
    <ul aria-label="Updates from your Gmail" className="mb-4 flex flex-col gap-2">
      {waiting.map(({ id, role, company, stage, subject, sender, sentence, at, messageId }) => (
        <li key={id}>
          <Notice
            Icon={MailIcon}
            actions={
              <>
                <Button
                  variant="section"
                  disabled={pending}
                  aria-label={`Move ${role} at ${company} to ${stage}`}
                  onClick={() => settle(id, `Moved to ${stage}.`, () => acceptUpdate(id, null))}
                >
                  Move to {stage}
                </Button>
                <Button
                  variant="section"
                  disabled={pending}
                  aria-label={`Dismiss the email about ${role} at ${company}`}
                  onClick={() => settle(id, "Dismissed.", () => dismissUpdate(id))}
                >
                  Dismiss
                </Button>
              </>
            }
          >
            <span className="font-semibold">
              Move {role} at {company} to {stage}?
            </span>
            <span className="text-note text-ink-muted mt-1 block break-words">
              {sender && `${sender}, `}
              <LocalDate at={at} />: {subject}
            </span>
            {sentence && (
              <span className="text-note text-ink-muted block break-words">
                &ldquo;{sentence}&rdquo;
              </span>
            )}
            {messageId && (
              <TextLink
                href={`https://mail.google.com/mail/#all/${encodeURIComponent(messageId)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-note"
              >
                Open in Gmail
              </TextLink>
            )}
          </Notice>
        </li>
      ))}
    </ul>
  );
}
