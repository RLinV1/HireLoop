"use client";

import { useState, useTransition } from "react";

import { SelectField } from "@/components/ui/select-field";
import { updateProfile } from "@/lib/profile-actions";

const CHOICES = [
  { value: "0", label: "Off" },
  { value: "7", label: "After 7 days" },
  { value: "14", label: "After 14 days" },
  { value: "21", label: "After 21 days" },
  { value: "30", label: "After 30 days" },
];

export function FollowUpDays({ initial }: { initial: number }) {
  const [days, setDays] = useState(String(initial));
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const options = CHOICES.some(({ value }) => value === days)
    ? CHOICES
    : [...CHOICES, { value: days, label: `After ${days} days` }];

  function pick(next: string) {
    const before = days;
    setDays(next);
    setError(null);
    start(async () => {
      const { error } = await updateProfile({ follow_up_days: Number(next) });
      if (error) {
        setDays(before);
        setError(error);
      }
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <SelectField
        id="follow-up-days"
        label="Follow-Up Suggestions"
        hideLabel
        value={days}
        options={options}
        onValueChange={pick}
        disabled={pending}
        describedBy="follow-up-line"
        className="w-40"
      />
      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
