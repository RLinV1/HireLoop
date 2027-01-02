"use client";

import { setGmailCodes, type GmailStatus } from "@/lib/gmail-actions";

import { needsConnect, showCodes } from "../notifications/gmail-codes-step";
import { GmailSwitch } from "../notifications/gmail-switch";
import {
  openIntegrations,
  publishGmailStatus,
  useGmailStatus,
} from "../notifications/use-gmail-status";
import { useStagedSetting } from "../unsaved-changes";

export function GmailCodes({ initial }: { initial: GmailStatus | null }) {
  const status = useGmailStatus(initial);
  if (!status || !showCodes(status)) return null;
  return (
    <ul className="border-border-subtle border-t pt-4">
      <CodesSwitch key={String(status.read_codes)} status={status} />
    </ul>
  );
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
          : "Fills the code a site emails you when HireLoop creates your account or fills in your email on Oracle, in Auto Apply or after you press Fill."
      }
      checked={on}
      disabled={false}
      onChange={setOn}
      onConnect={connect ? openIntegrations : undefined}
    />
  );
}
