"use client";

import { Switch } from "@/components/shadcn/switch";
import { updateProfile } from "@/lib/profile-actions";

import { useStagedSetting } from "../unsaved-changes";

/**
 * New Matches' switch, live (KAN-298): one flag gates both the bell and the
 * daily email, since the feature is one "alerts" idea to the student, not
 * two.
 */
export function JobAlertsSwitch({ initialEnabled }: { initialEnabled: boolean }) {
  const [enabled, setEnabled] = useStagedSetting(initialEnabled, (next) =>
    updateProfile({ job_alerts_enabled: next }),
  );

  return (
    <Switch
      checked={enabled}
      onCheckedChange={setEnabled}
      aria-labelledby="new-matches-label"
      aria-describedby="new-matches-line"
    />
  );
}
