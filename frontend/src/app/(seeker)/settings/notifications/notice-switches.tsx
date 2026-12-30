"use client";

import { useState, useTransition } from "react";

import { updateProfile, type ApplicantProfile } from "@/lib/profile-actions";

import { GmailSwitch } from "./gmail-switch";
import { NOTICES, type NoticeKey } from "./notices";

export function NoticeSwitches({ initial }: { initial: Pick<ApplicantProfile, NoticeKey> | null }) {
  const [on, setOn] = useState<Record<NoticeKey, boolean>>({
    notify_submitted: initial?.notify_submitted ?? false,
    notify_needs_input: initial?.notify_needs_input ?? false,
    notify_errors: initial?.notify_errors ?? false,
  });
  const [failed, setFailed] = useState<{ key: NoticeKey; text: string } | null>(null);
  const [pending, start] = useTransition();

  function toggle(key: NoticeKey, value: boolean) {
    setFailed(null);
    setOn((latest) => ({ ...latest, [key]: value }));
    start(async () => {
      const { error } = await updateProfile({ [key]: value });
      if (!error) return;
      setOn((latest) => ({ ...latest, [key]: !value }));
      setFailed({ key, text: error });
    });
  }

  return NOTICES.map(({ key, title, line }) => (
    <GmailSwitch
      key={key}
      id={key}
      title={title}
      line={line}
      checked={on[key]}
      disabled={pending}
      onChange={(value) => toggle(key, value)}
    >
      {failed?.key === key && (
        <p role="alert" className="text-note text-danger">
          {failed.text}
        </p>
      )}
    </GmailSwitch>
  ));
}
