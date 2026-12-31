"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Switch } from "@/components/shadcn/switch";
import { saveAutoApplySetting } from "@/lib/auto-apply-settings-actions";

import { useAskAutoApply } from "../../auto-apply/permission";

export function AllowSwitch({
  initial,
  labelledBy,
  describedBy,
}: {
  initial: boolean;
  labelledBy: string;
  describedBy: string;
}) {
  const ask = useAskAutoApply();
  const router = useRouter();
  const [on, setOn] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function change(next: boolean) {
    setError(null);
    startTransition(async () => {
      if (next) {
        setOn(await ask());
        return;
      }
      const { settings, error } = await saveAutoApplySetting("enabled", false);
      if (!settings) {
        setError(error ?? "Couldn't save that.");
        return;
      }
      setOn(settings.enabled);
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <Switch
        checked={on}
        disabled={pending}
        onCheckedChange={change}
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
