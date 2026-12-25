"use client";

import { useState, useTransition } from "react";

import { Switch } from "@/components/shadcn/switch";
import type { AutoApplySettings } from "@/lib/auto-apply-settings";
import { saveAutoApplySetting } from "@/lib/auto-apply-settings-actions";

/**
 * One Auto Apply setting's switch (Auto Apply, Experimental Features).
 * Optimistic, as New Matches' switch is: it flips at once and rolls back
 * only if the save fails. The save changes this one value over what the
 * API has now, so two switches never undo each other.
 */
export function SettingSwitch({
  initial,
  name,
  labelledBy,
  describedBy,
}: {
  initial: boolean;
  name: keyof AutoApplySettings;
  labelledBy: string;
  describedBy: string;
}) {
  const [enabled, setEnabled] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle(next: boolean) {
    setEnabled(next);
    setError(null);
    startTransition(async () => {
      const { settings, error } = await saveAutoApplySetting(name, next);
      if (error || !settings) {
        setEnabled(!next);
        setError(error ?? "Couldn't save that.");
        return;
      }
      setEnabled(settings[name]);
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Switch
        checked={enabled}
        disabled={pending}
        onCheckedChange={toggle}
        aria-labelledby={labelledBy}
        aria-describedby={describedBy}
      />
      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
