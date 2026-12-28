"use client";

import { useEffect } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";

import { useToast } from "@/components/ui/toast";
import { extensionState } from "@/lib/autofill-extension";
import { homeNote } from "@/lib/extension-setup";

/**
 * Shows a one-time toast when a seeker who already finished
 * onboarding lands here with `?installed=1`, sent by onboarding/applicant's
 * page.tsx after a sign-in that started from /extension-setup's former "I Already
 * Have One" (KAN-864), instead of showing onboarding's Extension step again.
 * The address proves nothing, so the extension itself is asked first: the
 * toast once said "installed" to people who had never added it. The param is stripped at once,
 * so a refresh or a Back never repeats it.
 */
export function InstalledToast() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const toast = useToast();
  const installed = params.get("installed") === "1";

  useEffect(() => {
    if (!installed) return;
    void extensionState().then((state) => {
      const { message, setup } = homeNote(state);
      toast.show({
        message,
        action: setup
          ? { label: "Set It Up", onClick: () => router.push("/extension-setup") }
          : undefined,
      });
    });
    router.replace(pathname);
  }, [installed, pathname, router, toast]);

  return null;
}
