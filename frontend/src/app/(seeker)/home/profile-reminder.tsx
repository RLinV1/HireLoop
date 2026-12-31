"use client";

import { UserCircleIcon } from "@phosphor-icons/react/ssr";
import { useState, useTransition } from "react";

import { Button, ButtonLink } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/lib/cn";

import { hideProfileReminder } from "./reminder-actions";

export function ProfileReminder({ href, className }: { href: string; className?: string }) {
  const toast = useToast();
  const [hidden, setHidden] = useState(false);
  const [, start] = useTransition();
  if (hidden) return null;

  function hide(until: "later" | "never") {
    setHidden(true);
    start(async () => {
      try {
        await hideProfileReminder(until);
        toast.show({
          message:
            until === "later"
              ? "We'll remind you in 3 days."
              : "We won't show this again. Your profile card still lists what's missing.",
        });
      } catch {
        setHidden(false);
        toast.show({ message: "Couldn't hide the reminder. Try again." });
      }
    });
  }

  return (
    <Notice
      Icon={UserCircleIcon}
      tone="brand"
      className={cn("py-1.5", className)}
      actions={
        <div className="-ml-1 flex items-center gap-1">
          <ButtonLink href={href} size="sm">
            Finish
          </ButtonLink>
          <Button variant="ghost" size="sm" onClick={() => hide("later")}>
            Remind Me Later
          </Button>
          <Button variant="ghost" size="sm" onClick={() => hide("never")}>
            Never Show
          </Button>
        </div>
      }
    >
      Your profile is unfinished.
    </Notice>
  );
}
