"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { saveAutoApplySetting } from "@/lib/auto-apply-settings-actions";

import { useAskAutoApply } from "../../auto-apply/permission";

export function AllowButton({ initial }: { initial: boolean }) {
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
      <Button
        variant={on ? "secondary" : "default"}
        size="sm"
        disabled={pending}
        onClick={() => change(!on)}
        aria-label={on ? "Disable Auto Apply" : "Enable Auto Apply"}
      >
        {on ? "Disable" : "Enable"}
      </Button>
      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
