"use client";

import { useOptimistic, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { setFollowing } from "@/lib/company-actions";

const OFFLINE = "Could not reach the server. Check your connection and try again.";

export function FollowButton({
  companyKey,
  name,
  initial,
  className,
}: {
  companyKey: string;
  name: string;
  initial: boolean;
  className?: string;
}) {
  const [following, setShown] = useOptimistic(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !following;
    setError(null);
    startTransition(async () => {
      setShown(next);
      const { error } = await setFollowing(companyKey, next).catch(() => ({
        error: OFFLINE,
      }));
      if (error) setError(error);
    });
  }

  return (
    <div className={cn("flex shrink-0 flex-col items-end gap-1", className)}>
      <Button
        variant={following ? "default" : "secondary"}
        size="sm"
        aria-pressed={following}
        aria-label={`Follow ${name}`}
        aria-busy={pending}
        onClick={() => {
          if (!pending) toggle();
        }}
      >
        {following ? "Following" : "Follow"}
      </Button>
      {error && (
        <p role="alert" className="text-note text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
