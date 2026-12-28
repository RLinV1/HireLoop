"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  checkGmail,
  startGmailOAuth,
  stopGmailReading,
  type GmailStatus,
} from "@/lib/gmail-actions";

export function GmailUpdates({
  status,
  onChange,
}: {
  status: GmailStatus;
  onChange: (status: GmailStatus) => void;
}) {
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  if (!status.read_available && !status.read_replies) return null;

  const failed = (text: string | null) =>
    setMessage({ ok: false, text: text ?? "Something went wrong. Please try again." });

  function turnOn() {
    setMessage(null);
    start(async () => {
      const { url, error } = await startGmailOAuth("replies");
      if (error || !url) return failed(error);
      window.location.assign(url);
    });
  }

  function turnOff() {
    setMessage(null);
    start(async () => {
      const { status: next, error } = await stopGmailReading();
      if (error || !next) return failed(error);
      onChange(next);
    });
  }

  function check() {
    setMessage(null);
    start(async () => {
      const { found, error } = await checkGmail();
      if (error) return failed(error);
      setMessage({
        ok: true,
        text:
          found === 0
            ? "Nothing new."
            : `${found} new ${found === 1 ? "suggestion" : "suggestions"} in your Applications Tracker.`,
      });
    });
  }

  return (
    <div
      role="group"
      aria-labelledby="gmail-updates-title"
      className="border-border-subtle flex flex-col gap-3 border-t pt-4"
    >
      <div>
        <p id="gmail-updates-title" className="text-label text-ink font-semibold">
          Suggest Stage Changes From Gmail
        </p>
        <p className="text-note text-ink-meta">
          HireLoop looks for emails that confirm or reject your applications, and asks before it
          moves one. It reads your Gmail every 15 minutes. Google asks you to let HireLoop read your
          mail and send your notification emails. It keeps the sender, the subject, the date, one
          sentence and Gmail&apos;s id of an email, only for emails about your applications. No AI
          model reads them.
        </p>
      </div>
      {status.read_error && (
        <p role="alert" className="text-note text-danger">
          Last check failed: {status.read_error}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {status.read_replies ? (
          <>
            <Button type="button" variant="secondary" disabled={pending} onClick={check}>
              Check Now
            </Button>
            <Button type="button" variant="decline" disabled={pending} onClick={turnOff}>
              Turn Off
            </Button>
          </>
        ) : (
          <Button type="button" variant="secondary" disabled={pending} onClick={turnOn}>
            Turn On With Google
          </Button>
        )}
      </div>
      {status.read_replies && (
        <p className="text-note text-ink-meta">
          Turn Off stops the reading. To take back Google&apos;s permission too, press Disconnect.
        </p>
      )}
      {message && (
        <p
          role={message.ok ? "status" : "alert"}
          className={message.ok ? "text-note text-ink" : "text-note text-danger"}
        >
          {message.text}
        </p>
      )}
    </div>
  );
}
