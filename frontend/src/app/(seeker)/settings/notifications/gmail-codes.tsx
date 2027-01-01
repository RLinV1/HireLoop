"use client";

import { setGmailCodes, type GmailStatus } from "@/lib/gmail-actions";

import { useStagedSetting } from "../unsaved-changes";
import { needsConnect, showCodes } from "./gmail-codes-step";
import { GmailSwitch } from "./gmail-switch";
import { openIntegrations, publishGmailStatus, useGmailStatus } from "./use-gmail-status";

export function GmailCodes({ initial }: { initial: GmailStatus | null }) {
  const status = useGmailStatus(initial);
  if (!status || !showCodes(status)) return null;
  return <CodesSwitch key={String(status.read_codes)} status={status} />;
}

function CodesSwitch({ status }: { status: GmailStatus }) {
  const [on, setOn] = useStagedSetting(status.read_codes, async (value) => {
    const { status: next, error } = await setGmailCodes(value);
    if (error || !next) return { error: error ?? "Something went wrong. Please try again." };
    publishGmailStatus(next);
    return { error: null };
  });
  const connect = needsConnect(status);

  return (
    <GmailSwitch
      id="gmail-codes"
      title="Fill Verification Codes From Gmail"
      line={
        connect
          ? `${status.connected ? "Allow this" : "Connect Gmail"} in Integrations to fill the codes sites email you.`
          : "Fills the code a site emails you while HireLoop creates your account."
      }
      checked={on}
      disabled={false}
      onChange={setOn}
      onConnect={connect ? openIntegrations : undefined}
    />
  );
}
