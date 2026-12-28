"use client";

import { useState, useTransition, type Dispatch, type SetStateAction } from "react";

import { Switch } from "@/components/shadcn/switch";
import { setGmailCodes, startGmailOAuth, type GmailStatus } from "@/lib/gmail-actions";

import { codesStep, showCodes } from "./gmail-codes-step";

export function GmailCodes({
  status,
  onChange,
}: {
  status: GmailStatus;
  onChange: Dispatch<SetStateAction<GmailStatus | null>>;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  if (!showCodes(status)) return null;

  const failed = (text: string | null) =>
    setError(text ?? "Something went wrong. Please try again.");

  function toggle(on: boolean) {
    setError(null);
    if (codesStep(status, on) === "google") {
      start(async () => {
        const { url, error } = await startGmailOAuth("codes");
        if (error || !url) return failed(error);
        window.location.assign(url);
      });
      return;
    }
    onChange((latest) => latest && { ...latest, read_codes: on });
    start(async () => {
      const { status: next, error } = await setGmailCodes(on);
      if (error || !next) {
        onChange((latest) => latest && { ...latest, read_codes: !on });
        return failed(error);
      }
      onChange(next);
    });
  }

  return (
    <div className="border-border-subtle flex flex-col gap-3 border-t pt-4">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p id="gmail-codes-title" className="text-label text-ink font-semibold">
            Fill Verification Codes From Gmail
          </p>
          <p className="text-note text-ink-meta">
            When a site emails you a code while HireLoop creates your account, HireLoop finds it in
            your Gmail and fills it. It looks only while a page asks for a code, or when you press
            the envelope in the extension. It never keeps the email or the code.
          </p>
        </div>
        <Switch
          checked={status.read_codes}
          disabled={pending}
          onCheckedChange={toggle}
          aria-labelledby="gmail-codes-title"
        />
      </div>
      {status.read_codes && !status.read_replies && (
        <p className="text-note text-ink-meta">
          To take back Google&apos;s permission, press Disconnect.
        </p>
      )}
      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
