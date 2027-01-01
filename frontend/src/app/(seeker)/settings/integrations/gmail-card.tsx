"use client";

import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";

import { GmailIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { TextLink } from "@/components/ui/text-link";
import {
  connectGmailWithPassword,
  disconnectGmail,
  getGmailStatus,
  sendGmailTest,
  startGmailOAuth,
  type GmailStatus,
} from "@/lib/gmail-actions";
import { gmailErrorSentence } from "@/lib/gmail-connect-errors";

import { asksForCodes, codesConnect, waitsForGoogle } from "../notifications/gmail-codes-step";
import {
  openIntegrations,
  publishGmailStatus,
  useGmailStatus,
} from "../notifications/use-gmail-status";
import { SettingRow } from "../setting-row";
import { useLeaveGuard } from "../unsaved-changes";
import { GMAIL_SETUP_PROMPT } from "./gmail-setup";

const REFRESH_MS = 5000;

const DISCONNECTED: Omit<
  GmailStatus,
  "oauth_available" | "read_available" | "setup_needed" | "notices_from"
> = {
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
  can_send: true,
  can_read: false,
};

/** What Google's callback says on the way back (`?gmail=connected`, or
 *  `?gmail=error&gmail_error=<code>`). Read in the browser: the section
 *  is drawn by a layout, which gets no search params. */
function ReturnNotice() {
  const params = useSearchParams();
  // Read once, then drop the params from the address bar, so a refresh or a
  // shared link doesn't show the notice again.
  const [{ result, code }] = useState(() => ({
    result: params.get("gmail"),
    code: params.get("gmail_error"),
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
        {gmailErrorSentence(code)}
      </p>
    );
  }
  return null;
}

/**
 * Integrations' Gmail card: the student connects their own Gmail, with an
 * app password or Google sign-in, and HireLoop emails them about their
 * applications from it. The app password lives in this component's state
 * only until submit, then the field is cleared; it is never put in a URL,
 * a log or browser storage.
 */
export function GmailCard({ initial }: { initial: GmailStatus | null }) {
  const status = useGmailStatus(initial);
  const [address, setAddress] = useState("");
  const [appPassword, setAppPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const leave = useLeaveGuard();
  const turnOn = useSearchParams().get("turn_on");
  const opened = useRef(false);

  useEffect(() => {
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const { status: next } = await getGmailStatus().catch(() => ({ status: null }));
      if (next) publishGmailStatus(next);
    }, REFRESH_MS);
    return () => clearInterval(timer);
  }, []);

  const askGoogle = useCallback((read?: "codes") => {
    startTransition(async () => {
      const { url, error } = await startGmailOAuth(read);
      if (error || !url) return setError(error ?? "Something went wrong. Please try again.");
      window.location.assign(url);
    });
  }, []);

  const asked = status != null && asksForCodes(turnOn, status);
  useEffect(() => {
    if (!asked || opened.current) return;
    opened.current = true;
    openIntegrations();
    askGoogle("codes");
  }, [asked, askGoogle]);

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
      publishGmailStatus(next);
      setAddress("");
      setTestResult(null);
    });
  }

  function google(read?: "codes") {
    setError(null);
    leave(() => askGoogle(read));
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

  async function copySetup() {
    setError(null);
    try {
      await navigator.clipboard.writeText(GMAIL_SETUP_PROMPT);
      setCopied(true);
    } catch {
      setError("Couldn't copy. The prompt is in docs/gmail-notifications.md.");
    }
  }

  function disconnect() {
    setError(null);
    startTransition(async () => {
      const { error } = await disconnectGmail();
      if (error) return setError(error);
      publishGmailStatus({
        ...DISCONNECTED,
        oauth_available: current.oauth_available,
        read_available: current.read_available,
        setup_needed: current.setup_needed,
        notices_from: current.notices_from,
      });
      setTestResult(null);
    });
  }

  const ownGmail = !current.notices_from;
  const sends = current.connected && ownGmail && current.can_send !== false;
  const showPassword = ownGmail && !current.connected && (passwordOpen || !current.oauth_available);
  const offersPassword = ownGmail && !current.connected && current.oauth_available && !passwordOpen;
  const reads = current.oauth_available || current.read_replies || current.read_codes;

  const codes = codesConnect(current);
  if (!ownGmail && !current.connected && !current.oauth_available) return null;

  return (
    <div
      className="border-border-subtle flex flex-col gap-3 border-b pb-3"
      aria-label="Gmail"
      role="group"
    >
      <ReturnNotice />
      <ul className="divide-border-subtle flex flex-col divide-y">
        <SettingRow
          Icon={GmailIcon}
          label="Gmail"
          value={
            <>
              {current.connected && current.address}
              {(!ownGmail || !current.connected) && (
                <span className="block">
                  {ownGmail
                    ? "Emails you about your applications from your own Gmail."
                    : "Only needed to fill verification codes."}
                </span>
              )}
              {waitsForGoogle(current) && (
                <span className="block">
                  Google shows a warning first. Only 100 people can connect.
                </span>
              )}
              {current.method === "oauth" && current.read_available && (
                <span className="block">In Testing mode, reconnect every 7 days.</span>
              )}
              {reads && (
                <TextLink className="text-note" href="/privacy#gmail">
                  What HireLoop Reads
                </TextLink>
              )}
            </>
          }
        >
          {current.connected ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={disconnect}
            >
              Disconnect
            </Button>
          ) : (
            current.oauth_available && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                disabled={pending}
                onClick={() => google(codes === "gmail" ? "codes" : undefined)}
              >
                Connect
              </Button>
            )
          )}
        </SettingRow>
        {showPassword && (
          <li className="py-3 last:pb-0">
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
              <div className="flex flex-wrap items-center justify-between gap-3">
                <TextLink
                  className="text-note"
                  href="https://myaccount.google.com/apppasswords"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Get an App Password From Google
                </TextLink>
                <Button type="submit" size="sm" disabled={pending || !address || !appPassword}>
                  Connect With App Password
                </Button>
              </div>
            </form>
          </li>
        )}
        {current.connected && ownGmail && !sends && (
          <SettingRow Icon={GmailIcon} label="Notification Emails" value="Off">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={() => google()}
            >
              Turn On With Google
            </Button>
          </SettingRow>
        )}
      </ul>
      {sends && current.last_error && (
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
      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}
      {(codes === "allow" || sends || offersPassword || current.setup_needed) && (
        <div className="flex flex-wrap items-center gap-3">
          {codes === "allow" && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={pending}
              onClick={() => google("codes")}
            >
              Allow Verification Codes
            </Button>
          )}
          {sends && (
            <Button type="button" variant="section" disabled={pending} onClick={test}>
              Send Test Email
            </Button>
          )}
          {offersPassword && (
            <Button type="button" variant="section" onClick={() => setPasswordOpen(true)}>
              Use an App Password
            </Button>
          )}
          {current.setup_needed && (
            <Button type="button" variant="section" onClick={copySetup}>
              {copied ? "Copied" : "Copy Setup Prompt"}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
