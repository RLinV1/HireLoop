"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

import { changedStages, needsRedraw, type Stages } from "./live-stages";
import { readStageChanges, rememberStage } from "./shown-list";

const EVERY_MS = 15_000;
export const STAGES_MOVED = "hireloop:stages-moved";

async function readStages(): Promise<Stages | null> {
  try {
    const res = await fetch("/api/application-stages", { cache: "no-store" });
    return res.ok ? ((await res.json()) as { stages: Stages }).stages : null;
  } catch {
    return null;
  }
}

export function LiveStages() {
  const router = useRouter();
  const pathname = usePathname();
  const path = useRef(pathname);
  useEffect(() => {
    path.current = pathname;
  }, [pathname]);

  useEffect(() => {
    let known: Stages | null = null;
    let asking = false;
    let stopped = false;

    async function look() {
      if (asking || document.visibilityState !== "visible") return;
      asking = true;
      const askedAt = Date.now();
      const stages = await readStages();
      asking = false;
      if (stopped || !stages) return;
      const moved = known ? changedStages(known, stages, readStageChanges(), askedAt) : {};
      known = stages;
      const ids = Object.keys(moved);
      for (const id of ids) rememberStage(id, moved[id]);
      if (ids.length) window.dispatchEvent(new Event(STAGES_MOVED));
      if (ids.length && needsRedraw(path.current)) router.refresh();
    }

    void look();
    const timer = setInterval(look, EVERY_MS);
    window.addEventListener("focus", look);
    document.addEventListener("visibilitychange", look);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("focus", look);
      document.removeEventListener("visibilitychange", look);
    };
  }, [router]);

  return null;
}
