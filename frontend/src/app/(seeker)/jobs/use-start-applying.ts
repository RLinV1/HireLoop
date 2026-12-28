"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { useToast } from "@/components/ui/toast";
import { askIfApplied } from "@/lib/ask-if-applied";
import { extensionState } from "@/lib/autofill-extension";
import { watchApplied } from "@/lib/watch-applied";

import { isApplied, startJob } from "./actions";
import { rememberStage } from "./shown-list";

export function useStartApplying(jobId: string, title: string) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const started = useRef<ReturnType<typeof startJob> | null>(null);
  const stopWatching = useRef<(() => void) | null>(null);
  useEffect(() => () => stopWatching.current?.(), []);

  function begin() {
    started.current = startJob(jobId);
  }

  async function settle() {
    const asked = started.current;
    started.current = null;
    if (!asked) return;
    const result = await asked.catch(() => null);
    if (!result?.stage) {
      toast.show({
        message: `Couldn't add ${title} to your Tracker. ${result?.error ?? ""}`.trim(),
      });
      return;
    }
    rememberStage(jobId, result.stage);
    if (pathname.startsWith("/applications/")) router.refresh();
    if (result.stage !== "in_progress") return;
    toast.show({
      message: "In Progress on your Tracker.",
      actions: [
        {
          label: "View",
          onClick: () => router.push(`/applications/${encodeURIComponent(jobId)}`),
        },
      ],
    });
  }

  function applied() {
    toast.show({ message: `${title} is marked applied. HireLoop saw you submit it.` });
    rememberStage(jobId, "applied");
  }

  async function start(ask: () => void, onApplied: () => void) {
    begin();
    if (askIfApplied(await extensionState())) return ask();
    stopWatching.current?.();
    stopWatching.current = watchApplied(
      () => isApplied(jobId),
      () => {
        applied();
        onApplied();
      },
    );
    await settle();
  }

  return { start, settle };
}
