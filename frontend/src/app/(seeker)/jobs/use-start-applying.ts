"use client";

import { usePathname, useRouter } from "next/navigation";
import { useRef } from "react";

import { useToast } from "@/components/ui/toast";

import { startJob } from "./actions";
import { rememberStage } from "./shown-list";

export function useStartApplying(jobId: string, title: string) {
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const started = useRef<ReturnType<typeof startJob> | null>(null);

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

  return { begin, settle };
}
