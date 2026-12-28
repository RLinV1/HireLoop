"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

import { Switch } from "@/components/shadcn/switch";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { TextLink } from "@/components/ui/text-link";
import {
  connectGmailWithPassword,
  disconnectGmail,
  sendGmailTest,
  startGmailOAuth,
  updateGmailNotify,
  type GmailNotifyFlags,
  type GmailStatus,
} from "@/lib/gmail-actions";

import { GmailCodes } from "./gmail-codes";
import { GmailUpdates } from "./gmail-updates";

const SWITCHES = [
  { key: "notify_submitted", title: "Application Submitted" },
  { key: "notify_needs_input", title: "Needs Your Input" },
  { key: "notify_errors", title: "Errors" },
] as const;

const DISCONNECTED: Omit<GmailStatus, "oauth_available" | "read_available"> = {
  connected: false,
  method: null,
  address: null,
  notify_submitted: true,
  notify_needs_input: true,
  notify_errors: true,
  last_sent_at: null,
  last_error: null,
  read_replies: false,
  read_error: null,
  read_codes: false,
};

/** What Google's callback says on the way back (`?gmail=connected`, or
 *  `?gmail=error&gmail_error=<message>`). Read in the browser: the section
 *  is drawn by a layout, which gets no search params. */
function ReturnNotice() {
  const params = useSearchParams();
  // Read once, then drop the params from the address bar, so a refresh or a
  // shared link doesn't show the notice again.
  const [{ result, message }] = useState(() => ({
    result: params.get("gmail"),
    message: params.get("gmail_error"),
  }));
  useEffect(() => {
    if (!result) return;
    const url = new URL(window.location.href);
    url.searchParams.delete("gmail");
    url.searchParams.delete("gmail_error");
    window.history.replaceState(null, "", url);
  }, [result]);
  if (result === "connected") {
    return (
      <p role="status" className="bg-positive-tint text-ink rounded-control text-body px-4 py-3">
        Gmail is connected.
      </p>
    );
  }
  if (result === "error") {
    return (
      <p role="alert" className="bg-danger-tint text-ink rounded-control text-body px-4 py-3">
        {message || "Could not connect Gmail. Please try again."}
      </p>
    );
  }
  return null;
}

/**
 * Notifications' Gmail card: the student connects their own Gmail, with an
 * app password or Google sign-in, and HireLoop emails them about their
 * applications from it. The app password lives in this component's state
 * only until submit, then the field is cleared; it is never put in a URL,
 * a log or browser storage.
 */
export function GmailCard({ initial }: { initial: GmailStatus | null }) {
  const [status, setStatus] = useState<GmailStatus | null>(initial);
  const [address, setAddress] = useState("");
  const [appPassword, setAppPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  if (!status) {
    return (
      <p role="alert" className="text-note text-danger">
        Could not load your Gmail connection. Refresh to try again.
      </p>
    );
  }
  const current = status;

  function connect(e: React.FormEvent) {
    e.preventDefault();
    const submitted = appPassword;
    setError(null);
    // Google's app passwords are 16 letters, shown in groups with spaces.
    if (submitted.replace(/\s/g, "").length !== 16) {
      return setError("An app password has 16 letters. Copy it from your Google account as shown.");
    }
    setAppPassword("");
    startTransition(async () => {
      const { status: next, error } = await connectGmailWithPassword(address.trim(), submitted);
      if (error || !next) return setError(error ?? "Something went wrong. Please try again.");
      setStatus(next);
      setAddress("");
      setTestResult(null);
    });
  }

  function google() {
    setError(null);
    startTransition(async () => {
      const { url, error } = await startGmailOAuth();
      if (error || !url) return setError(error ?? "Something went wrong. Please try again.");
      window.location.assign(url);
    });
  }

  function toggle(key: keyof GmailNotifyFlags, value: boolean) {
    setError(null);
    setStatus((latest) => latest && { ...latest, [key]: value });
    startTransition(async () => {
      const { status: next, error } = await updateGmailNotify({ [key]: value });
      if (error || !next) {
        setStatus((latest) => latest && { ...latest, [key]: !value }); // roll back
        setError(error ?? "Something went wrong. Please try again.");
        return;
      }
      setStatus(next);
    });
  }

  function test() {
    setError(null);
    setTestResult(null);
    startTransition(async () => {
      const { sent, error } = await sendGmailTest();
      setTestResult(
        sent
          ? { ok: true, text: "Test email sent. Check your inbox." }
          : { ok: false, text: error ?? "The test email was not sent." },
      );
    });
  }

  function disconnect() {
    setError(null);
    startTransition(async () => {
      const { error } = await disconnectGmail();
      if (error) return setError(error);
      setStatus({
        ...DISCONNECTED,
        oauth_available: current.oauth_available,
        read_available: current.read_available,
      });
      setTestResult(null);
    });
  }

  return (
    <div className="flex flex-col gap-3" aria-labelledby="gmail-title" role="group">
      <div>
        <p id="gmail-title" className="text-label text-ink font-semibold">
          Gmail
        </p>
        <p className="text-note text-ink-meta">
          Get an email from your own Gmail when an application is submitted, needs your input, or
          fails. Your sign-in is stored encrypted on this server.
        </p>
      </div>
      <ReturnNotice />
      {current.connected ? (
        <>
          <p className="text-body text-ink">
            Connected as <span className="font-semibold">{current.address}</span> (
            {current.method === "oauth" ? "Google sign-in" : "app password"})
          </p>
          <ul className="divide-border-subtle flex flex-col divide-y">
            {SWITCHES.map(({ key, title }) => (
              <li key={key} className="flex items-center gap-4 py-2 first:pt-0 last:pb-0">
                <p id={`gmail-${key}`} className="text-label text-ink min-w-0 flex-1">
                  {title}
                </p>
                <Switch
                  checked={current[key]}
                  disabled={pending}
                  onCheckedChange={(v) => toggle(key, v)}
                  aria-labelledby={`gmail-${key}`}
                />
              </li>
            ))}
          </ul>
          {current.last_error && (
            <p role="alert" className="text-note text-danger">
              Last send failed: {current.last_error}
            </p>
          )}
          {testResult && (
            <p
              role={testResult.ok ? "status" : "alert"}
              className={testResult.ok ? "text-note text-ink" : "text-note text-danger"}
            >
              {testResult.text}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" disabled={pending} onClick={test}>
              Send Test Email
            </Button>
            <Button type="button" variant="decline" disabled={pending} onClick={disconnect}>
              Disconnect
            </Button>
          </div>
        </>
      ) : (
        <>
          <form onSubmit={connect} className="flex flex-col gap-3" autoComplete="off">
            <TextField
              id="gmail-address"
              label="Gmail Address"
              type="email"
              autoComplete="off"
              required
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
            <TextField
              id="gmail-app-password"
              label="App Password"
              type="password"
              autoComplete="off"
              required
              value={appPassword}
              onChange={(e) => setAppPassword(e.target.value)}
            />
            <p className="text-note text-ink-meta">
              Make one at{" "}
              <TextLink
                href="https://myaccount.google.com/apppasswords"
                target="_blank"
                rel="noopener noreferrer"
              >
                myaccount.google.com/apppasswords
              </TextLink>
              . 2-Step Verification must be on for your Google account.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={pending || !address || !appPassword}>
                Connect
              </Button>
              {current.oauth_available && (
                <Button type="button" variant="secondary" disabled={pending} onClick={google}>
                  Sign In With Google
                </Button>
              )}
            </div>
          </form>
        </>
      )}
      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}
      <GmailUpdates status={current} onChange={setStatus} />
      <GmailCodes status={current} onChange={setStatus} />
    </div>
  );
}
