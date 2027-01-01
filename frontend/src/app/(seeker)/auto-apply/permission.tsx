"use client";

import { LightningIcon } from "@phosphor-icons/react/ssr";
import { useRouter } from "next/navigation";
import { createContext, use, useCallback, useRef, useState, type ReactNode } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Button } from "@/components/ui/button";
import { Notice } from "@/components/ui/notice";
import { TextLink } from "@/components/ui/text-link";
import { openNextApplication, type OpenApplicationResult } from "@/lib/autofill-extension";
import { getAutoApplySettings, saveAutoApplySetting } from "@/lib/auto-apply-settings-actions";

const ALLOWS = [
  "Create accounts on job sites, with your email and a password kept in your Password Manager",
  "Sign in to those accounts",
  "Agree to a site's terms, privacy policy, nondisclosure agreement and application messages",
  "Write answers with HireLoop AI when you have none saved",
  "Submit applications without you reading them first",
];

const Permission = createContext<() => Promise<boolean>>(async () => false);

export function AutoApplyPermission({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const answer = useRef<((allowed: boolean) => void) | null>(null);

  const finish = useCallback((allowed: boolean) => {
    setOpen(false);
    answer.current?.(allowed);
    answer.current = null;
  }, []);

  const ask = useCallback(async () => {
    const settings = await getAutoApplySettings();
    // Only a read that says it is on skips the question: a failed read
    // (null) asks, and Allow saves it, so the switch never shows On while
    // the server still has it off.
    if (settings?.enabled) return true;
    answer.current?.(false);
    setError(null);
    setOpen(true);
    return new Promise<boolean>((resolve) => {
      answer.current = resolve;
    });
  }, []);

  async function allow() {
    setSaving(true);
    const { settings, error } = await saveAutoApplySetting("enabled", true);
    setSaving(false);
    if (!settings?.enabled) {
      setError(error ?? "Couldn't turn on Auto Apply. Try again.");
      return;
    }
    finish(true);
    router.refresh();
  }

  return (
    <Permission value={ask}>
      {children}
      <Dialog open={open} onOpenChange={(next) => !next && !saving && finish(false)}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Turn On Auto Apply?</DialogTitle>
            <DialogDescription>
              HireLoop opens each job you queue in a background tab in Chrome, fills the form from
              your profile and resume, and submits it.
            </DialogDescription>
          </DialogHeader>
          <div className="text-body text-ink-meta flex flex-col gap-4">
            <div>
              <p className="text-ink font-semibold">You let HireLoop:</p>
              <ul className="mt-2 flex list-disc flex-col gap-1 pl-5">
                {ALLOWS.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            </div>
            <p>You can&apos;t take an application back once it is sent.</p>
            <p>
              A CAPTCHA or a question HireLoop can&apos;t answer waits for you. When a job
              can&apos;t finish, you get a notification in HireLoop.
            </p>
            <p>
              Some sites email you a code. For those, also turn on{" "}
              <TextLink href="/settings/notifications" onClick={() => finish(false)}>
                Fill Verification Codes From Gmail
              </TextLink>
              . Without it, those jobs wait for you.
            </p>
            <p>
              To press Submit yourself, turn off Submit for Me in Settings. You can turn off Auto
              Apply there too.
            </p>
            {error && (
              <p role="alert" className="text-danger">
                {error}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="secondary" disabled={saving} onClick={() => finish(false)}>
              Not Now
            </Button>
            <Button disabled={saving} onClick={allow}>
              Turn On Auto Apply
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Permission>
  );
}

export function useAskAutoApply() {
  return use(Permission);
}

export function useOpenApplications() {
  const ask = useAskAutoApply();
  return useCallback(
    async (picked?: string[]): Promise<OpenApplicationResult> =>
      (await ask()) ? openNextApplication(picked) : { opened: false, reason: "not_allowed" },
    [ask],
  );
}

export function PermissionNotice() {
  const ask = useAskAutoApply();
  return (
    <Notice
      Icon={LightningIcon}
      className="mb-4"
      actions={
        <Button size="sm" onClick={() => void ask()}>
          Turn On Auto Apply
        </Button>
      }
    >
      Auto Apply is off. Your queue waits until you turn it on.
    </Notice>
  );
}
