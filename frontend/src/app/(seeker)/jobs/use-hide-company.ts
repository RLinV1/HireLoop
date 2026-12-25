"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

import { useToast } from "@/components/ui/toast";
import { hideCompany, showCompany } from "@/lib/hidden-company-actions";

import { rememberHidden } from "./shown-list";

const OFFLINE = { data: null, error: "Could not reach the server." };

export function useHideCompany() {
  const router = useRouter();
  const toast = useToast();
  const [pending, start] = useTransition();

  function show(name: string, key: string) {
    start(async () => {
      const { error } = await showCompany(key).catch(() => OFFLINE);
      if (error) return void toast.show({ message: `Couldn't show ${name} again. ${error}` });
      rememberHidden(key, null);
      router.refresh();
    });
  }

  function hide(name: string) {
    if (pending) return;
    start(async () => {
      const { data, error } = await hideCompany(name).catch(() => OFFLINE);
      if (!data) return void toast.show({ message: `Couldn't hide ${name}. ${error}` });
      rememberHidden(data.company_key, data.spellings);
      toast.show({
        message: `Jobs at ${name} are hidden.`,
        action: { label: "Undo", onClick: () => show(name, data.company_key) },
      });
      router.refresh();
    });
  }

  return { hide, show, pending };
}
