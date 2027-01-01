"use client";

import { SelectField } from "@/components/ui/select-field";
import { updateProfile } from "@/lib/profile-actions";

import { useStagedSetting } from "../unsaved-changes";

const CHOICES = [
  { value: "0", label: "Off" },
  { value: "7", label: "After 7 days" },
  { value: "14", label: "After 14 days" },
  { value: "21", label: "After 21 days" },
  { value: "30", label: "After 30 days" },
];

export function FollowUpDays({ initial }: { initial: number }) {
  const [days, setDays] = useStagedSetting(String(initial), (next) =>
    updateProfile({ follow_up_days: Number(next) }),
  );
  const options = CHOICES.some(({ value }) => value === days)
    ? CHOICES
    : [...CHOICES, { value: days, label: `After ${days} days` }];

  return (
    <SelectField
      id="follow-up-days"
      label="Follow-Up Suggestions"
      hideLabel
      value={days}
      options={options}
      onValueChange={setDays}
      describedBy="follow-up-line"
      className="w-40"
    />
  );
}
