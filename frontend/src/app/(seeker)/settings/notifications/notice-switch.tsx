"use client";

import { useStagedSetting } from "../unsaved-changes";
import { GmailSwitch } from "./gmail-switch";

export function NoticeSwitch({
  id,
  title,
  line,
  initial,
  save,
}: {
  id: string;
  title: string;
  line?: string;
  initial: boolean;
  save: (value: boolean) => Promise<{ error: string | null }>;
}) {
  const [on, setOn] = useStagedSetting(initial, save);
  return (
    <GmailSwitch id={id} title={title} line={line} checked={on} disabled={false} onChange={setOn} />
  );
}
