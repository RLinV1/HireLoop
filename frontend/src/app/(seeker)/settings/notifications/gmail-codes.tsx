"use client";

import { useState, useTransition, type Dispatch, type SetStateAction } from "react";

import { setGmailCodes, startGmailOAuth, type GmailStatus } from "@/lib/gmail-actions";

import { codesStep, showCodes, waitsForGoogle } from "./gmail-codes-step";
import { GmailSwitch } from "./gmail-switch";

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
    <GmailSwitch
      id="gmail-codes"
      title="Fill Verification Codes From Gmail"
      line="Fills the code a site emails you while HireLoop creates your account."
      checked={status.read_codes}
      disabled={pending}
      onChange={toggle}
    >
      {waitsForGoogle(status) && (
        <p className="text-note text-ink-meta">
          Google hasn&apos;t approved HireLoop yet. It shows a warning, and only 100 people can
          connect.
        </p>
      )}
      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}
    </GmailSwitch>
  );
}
