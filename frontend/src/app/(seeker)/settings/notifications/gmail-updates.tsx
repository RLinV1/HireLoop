"use client";

import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import {
  checkGmail,
  startGmailOAuth,
  stopGmailReading,
  type GmailStatus,
} from "@/lib/gmail-actions";

import { useLeaveGuard } from "../unsaved-changes";
import { GmailSwitch } from "./gmail-switch";
import { publishGmailStatus, useGmailStatus } from "./use-gmail-status";

export function GmailUpdates({ initial }: { initial: GmailStatus | null }) {
  const status = useGmailStatus(initial);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const leave = useLeaveGuard();
  if (!status || (!status.read_available && !status.read_replies)) return null;

  const failed = (text: string | null) =>
    setMessage({ ok: false, text: text ?? "Something went wrong. Please try again." });

  function turnOn() {
    setMessage(null);
    leave(() =>
      start(async () => {
        const { url, error } = await startGmailOAuth("replies");
        if (error || !url) return failed(error);
        window.location.assign(url);
      }),
    );
  }

  function turnOff() {
    setMessage(null);
    start(async () => {
      const { status: next, error } = await stopGmailReading();
      if (error || !next) return failed(error);
      publishGmailStatus(next);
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
    <GmailSwitch
      id="gmail-updates"
      title="Suggest Stage Changes From Gmail"
      line="Finds replies to your applications and asks before it moves one."
      checked={status.read_replies}
      disabled={pending}
      onChange={(on) => (on ? turnOn() : turnOff())}
    >
      {status.read_error && (
        <p role="alert" className="text-note text-danger">
          Last check failed: {status.read_error}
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
      {status.read_replies && (
        <Button
          type="button"
          variant="section"
          className="self-start"
          disabled={pending}
          onClick={check}
        >
          Check Now
        </Button>
      )}
    </GmailSwitch>
  );
}
