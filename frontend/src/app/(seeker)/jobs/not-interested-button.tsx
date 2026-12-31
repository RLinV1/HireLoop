"use client";

import { ProhibitIcon } from "@phosphor-icons/react/ssr";
import { useRouter } from "next/navigation";
import { useSyncExternalStore, useTransition } from "react";

import { IconButton } from "@/components/ui/icon-button";
import { useToast } from "@/components/ui/toast";

import type { ApplicationStage } from "../auto-apply/actions";
import { swipePass, swipeUnpass } from "../auto-apply/swipe/actions";
import { saveJob } from "./actions";
import { readStageChanges, rememberStage, subscribeStageChanges } from "./shown-list";

const OFFLINE = { error: "Could not reach the server." };

export function NotInterestedButton({
  jobId,
  title,
  stage,
}: {
  jobId: string;
  title: string;
  stage: ApplicationStage | null;
}) {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const changed = useSyncExternalStore(
    subscribeStageChanges,
    () => readStageChanges()?.[jobId],
    () => undefined,
  );
  const now = changed ? changed.stage : stage;
  const passed = now === "skipped";
  if (now !== null && now !== "saved" && !passed) return null;

  // `saved`: the job was on the Tracker before the press, so Undo puts it
  // back there. Bringing back a skipped row deletes it, which would also
  // take a saved job off the Tracker for good.
  function takeBack(saved = false) {
    start(async () => {
      const { error } = await swipeUnpass(jobId).catch(() => OFFLINE);
      if (error) return void toast.show({ message: `Couldn't bring ${title} back. ${error}` });
      if (saved) {
        const back = await saveJob(jobId).catch(() => ({ stage: null, ...OFFLINE }));
        if (back.error)
          return void toast.show({ message: `Couldn't save ${title} again. ${back.error}` });
      }
      rememberStage(jobId, saved ? "saved" : null);
      router.refresh();
    });
  }

  function pass() {
    const saved = now === "saved";
    start(async () => {
      const { error } = await swipePass(jobId).catch(() => OFFLINE);
      if (error) return void toast.show({ message: `Couldn't hide ${title}. ${error}` });
      rememberStage(jobId, "skipped");
      toast.show({
        message: saved
          ? `You won't see ${title} on the Jobs page again, and it's off your Tracker.`
          : `You won't see ${title} on the Jobs page again.`,
        action: { label: "Undo", onClick: () => takeBack(saved) },
      });
    });
  }

  return (
    <IconButton
      label={passed ? `Show ${title} again` : `Not Interested in ${title}`}
      tooltip={passed ? "Show Again" : "Not Interested"}
      variant="glyph"
      data-shortcut="dismiss"
      disabled={pending}
      onClick={passed ? () => takeBack() : pass}
    >
      <ProhibitIcon aria-hidden weight={passed ? "fill" : undefined} className="size-4" />
    </IconButton>
  );
}
