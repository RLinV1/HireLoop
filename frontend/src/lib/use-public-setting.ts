"use client";

import { useSyncExternalStore } from "react";

import { publicSetting, type PublicSetting } from "@/lib/public-settings";

const never = () => () => {};

export function usePublicSetting(name: PublicSetting): string | undefined {
  return useSyncExternalStore(
    never,
    () => publicSetting(name),
    () => undefined,
  );
}
