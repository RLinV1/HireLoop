"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { GoogleCalendarIcon } from "@/components/icons";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ConfirmButtons } from "@/components/ui/confirm-buttons";
import {
  disconnectCalendar,
  getCalendarStatus,
  startCalendarOAuth,
  type CalendarStatus,
} from "@/lib/calendar-actions";
import { gmailErrorSentence } from "@/lib/gmail-connect-errors";

import { SettingRow } from "../setting-row";
import { useLeaveGuard } from "../unsaved-changes";
import { calendarReady } from "./calendar-ready";

const FAILED = "Google sign-in failed. Try Connect again.";
const WENT_WRONG = "Something went wrong. Please try again.";
const REFRESH_MS = 5000;

type Said = { ok: boolean; text: string };

function returned(result: string | null, code: string | null): Said | null {
  if (result === "connected")
    return {
      ok: true,
      text: "Google Calendar is connected. Your HireLoop calendar appears in a few minutes.",
    };
  if (result === "error") return { ok: false, text: gmailErrorSentence(code, FAILED) };
  return null;
}

export function CalendarCard({ initial }: { initial: CalendarStatus | null }) {
  const params = useSearchParams();
  const [status, setStatus] = useState(initial);
  const [said, setSaid] = useState(() =>
    returned(params.get("calendar"), params.get("calendar_error")),
  );
  const [asking, setAsking] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const [pending, startTransition] = useTransition();
  const keep = useRef<HTMLButtonElement>(null);
  const leave = useLeaveGuard();

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("calendar")) return;
    url.searchParams.delete("calendar");
    url.searchParams.delete("calendar_error");
    window.history.replaceState(null, "", url);
  }, []);

  useEffect(() => {
    if (asking) keep.current?.focus();
  }, [asking]);

  useEffect(() => {
    if (!waiting) return;
    let live = true;
    const timer = setInterval(async () => {
      if (document.hidden) return;
      const { data } = await getCalendarStatus().catch(() => ({ data: null }));
      if (!live || !data || !calendarReady(data)) return;
      setStatus(data);
      setSaid(returned("connected", null));
      setWaiting(false);
    }, REFRESH_MS);
    return () => {
      live = false;
      clearInterval(timer);
    };
  }, [waiting]);

  if (!status) {
    return (
      <p role="alert" className="text-note text-danger py-3">
        Could not load your Google Calendar connection. Refresh to try again.
      </p>
    );
  }

  function connect() {
    setSaid(null);
    leave(() =>
      startTransition(async () => {
        const { data, error } = await startCalendarOAuth();
        if (!data?.url) return setSaid({ ok: false, text: error ?? WENT_WRONG });
        setWaiting(true);
        window.location.assign(data.url);
      }),
    );
  }

  function disconnect() {
    setSaid(null);
    setWaiting(false);
    startTransition(async () => {
      const { data, error } = await disconnectCalendar();
      setAsking(false);
      if (!data) return setSaid({ ok: false, text: error ?? WENT_WRONG });
      setStatus(
        (now) =>
          now && {
            ...now,
            connected: false,
            address: null,
            needs_sign_in: false,
            last_error: null,
          },
      );
      if (!data.calendar_removed)
        setSaid({
          ok: false,
          text: "Disconnected, but the HireLoop calendar could not be deleted. Delete it in Google Calendar.",
        });
    });
  }

  const { available, connected, address, needs_sign_in, last_error } = status;

  return (
    <div role="group" aria-label="Google Calendar" className="flex flex-col gap-3">
      <ul>
        <SettingRow
          Icon={GoogleCalendarIcon}
          label={
            <>
              Google Calendar
              {!available && !connected && <Badge tone="inert">Not Set Up</Badge>}
            </>
          }
          value={
            <>
              {connected && <span className="block">{address}</span>}
              <span className="block">
                {connected
                  ? "Your interviews and deadlines are on a calendar named HireLoop."
                  : "Puts your interviews and deadlines in Google Calendar."}
              </span>
              {available && !connected && (
                <span className="block">HireLoop can&apos;t see your other calendars.</span>
              )}
            </>
          }
        >
          {connected ? (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={pending || asking}
              onClick={() => setAsking(true)}
            >
              Disconnect
            </Button>
          ) : (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={pending || !available}
              onClick={connect}
            >
              Connect
            </Button>
          )}
        </SettingRow>
      </ul>
      {asking && (
        <div className="flex flex-col gap-2">
          <p className="text-body text-ink">
            Disconnect Google Calendar? This deletes the HireLoop calendar from your Google account.
          </p>
          <ConfirmButtons
            act="Disconnect"
            size="sm"
            keepRef={keep}
            busy={pending}
            onKeep={() => setAsking(false)}
            onAct={disconnect}
            className="justify-start"
          />
        </div>
      )}
      {connected && last_error && (
        <p role="alert" className="text-note text-danger">
          {last_error}
        </p>
      )}
      {connected && needs_sign_in && available && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          disabled={pending}
          onClick={connect}
          className="self-start"
        >
          Connect Again
        </Button>
      )}
      {said && (
        <p
          role={said.ok ? "status" : "alert"}
          className={said.ok ? "text-note text-ink" : "text-note text-danger"}
        >
          {said.text}
        </p>
      )}
    </div>
  );
}
