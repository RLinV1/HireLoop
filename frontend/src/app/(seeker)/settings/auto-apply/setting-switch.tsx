"use client";

import { Switch } from "@/components/shadcn/switch";
import type { AutoApplySettings } from "@/lib/auto-apply-settings";
import { saveAutoApplySetting } from "@/lib/auto-apply-settings-actions";

import { useStagedSetting } from "../unsaved-changes";

/**
 * One Auto Apply setting's switch (Auto Apply, Experimental Features).
 * It waits for Save, as every Settings switch does. The save changes this one value over what the
 * API has now, so two switches never undo each other.
 */
export function SettingSwitch({
  initial,
  name,
  labelledBy,
  describedBy,
  disabled = false,
}: {
  initial: boolean;
  name: keyof AutoApplySettings;
  labelledBy: string;
  describedBy: string;
  disabled?: boolean;
}) {
  const [enabled, setEnabled] = useStagedSetting(initial, async (next) => {
    const { settings, error } = await saveAutoApplySetting(name, next);
    return { error: settings ? null : (error ?? "Couldn't save that.") };
  });

  return (
    <Switch
      checked={enabled}
      disabled={disabled}
      onCheckedChange={setEnabled}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
    />
  );
}
