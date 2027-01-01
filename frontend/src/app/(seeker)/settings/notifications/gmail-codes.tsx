"use client";

import { useSearchParams } from "next/navigation";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useTransition,
  type Dispatch,
  type SetStateAction,
} from "react";

import { setGmailCodes, startGmailOAuth, type GmailStatus } from "@/lib/gmail-actions";

import { useLeaveGuard, useStagedSetting } from "../unsaved-changes";
import { asksForCodes, needsConnect, showCodes, waitsForGoogle } from "./gmail-codes-step";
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
  const leave = useLeaveGuard();
  const turnOn = useSearchParams().get("turn_on");
  const opened = useRef(false);
  const [on, setOn] = useStagedSetting(status.read_codes, async (value) => {
    const { status: next, error } = await setGmailCodes(value);
    if (error || !next) return { error: error ?? "Something went wrong. Please try again." };
    onChange(next);
    return { error: null };
  });

  const askGoogle = useCallback(() => {
    start(async () => {
      const { url, error } = await startGmailOAuth("codes");
      if (error || !url) return setError(error ?? "Something went wrong. Please try again.");
      window.location.assign(url);
    });
  }, []);

  const asked = asksForCodes(turnOn, status);
  useEffect(() => {
    if (!asked || opened.current) return;
    opened.current = true;
    const here = new URL(window.location.href);
    here.searchParams.delete("turn_on");
    window.history.replaceState(null, "", here);
    askGoogle();
  }, [asked, askGoogle]);

  if (!showCodes(status)) return null;

  function toggle(next: boolean) {
    setError(null);
    setOn(next);
  }

  function connect() {
    setError(null);
    leave(askGoogle);
  }

  return (
    <GmailSwitch
      id="gmail-codes"
      title="Fill Verification Codes From Gmail"
      line="Fills the code a site emails you while HireLoop creates your account."
      checked={on}
      disabled={pending}
      onChange={toggle}
      onConnect={needsConnect(status) ? connect : undefined}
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
