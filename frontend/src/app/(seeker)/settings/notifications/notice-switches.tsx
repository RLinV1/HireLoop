"use client";

import { updateProfile, type ApplicantProfile } from "@/lib/profile-actions";

import { NoticeSwitch } from "./notice-switch";
import { NOTICES, type NoticeKey } from "./notices";

export function NoticeSwitches({ initial }: { initial: Pick<ApplicantProfile, NoticeKey> | null }) {
  return NOTICES.map(({ key, title, line }) => (
    <NoticeSwitch
      key={key}
      id={key}
      title={title}
      line={line}
      initial={initial?.[key] ?? false}
      save={(value) => updateProfile({ [key]: value })}
    />
  ));
}
