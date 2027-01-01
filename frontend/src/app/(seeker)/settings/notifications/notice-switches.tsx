"use client";

import { Fragment, type ReactNode } from "react";

import { updateGmailNotify, type GmailStatus } from "@/lib/gmail-actions";
import { updateProfile, type ApplicantProfile } from "@/lib/profile-actions";

import { GmailSwitch } from "./gmail-switch";
import { NoticeSwitch } from "./notice-switch";
import { NOTICES, type NoticeKey } from "./notices";
import { openIntegrations, publishGmailStatus, useGmailStatus } from "./use-gmail-status";

export function NoticeSwitches({
  profile,
  gmail,
  children,
}: {
  profile: Pick<ApplicantProfile, NoticeKey> | null;
  gmail: GmailStatus | null;
  children: ReactNode;
}) {
  const status = useGmailStatus(gmail);
  const ownGmail = !status?.notices_from;

  if (!status || (ownGmail && (!status.connected || status.can_send === false))) {
    return (
      <>
        {status && (
          <GmailSwitch
            id="application-emails"
            title="Application Emails"
            line="Connect Gmail in Integrations to get emails about your applications."
            checked={false}
            disabled={false}
            onChange={openIntegrations}
            onConnect={openIntegrations}
          />
        )}
        {children}
      </>
    );
  }

  async function save(key: NoticeKey, value: boolean) {
    if (!ownGmail) return updateProfile({ [key]: value });
    const { status: next, error } = await updateGmailNotify({ [key]: value });
    if (error || !next) return { error: error ?? "Something went wrong. Please try again." };
    publishGmailStatus(next);
    return { error: null };
  }

  return NOTICES.map(({ key, title, line }) => (
    <Fragment key={key}>
      <NoticeSwitch
        key={String(ownGmail)}
        id={key}
        title={title}
        line={line}
        initial={(ownGmail ? status[key] : profile?.[key]) ?? false}
        save={(value) => save(key, value)}
      />
      {key === "notify_submitted" && children}
    </Fragment>
  ));
}
