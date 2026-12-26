"use client";

import { CheckCircleIcon, WarningCircleIcon } from "@phosphor-icons/react/ssr";
import { useActionState, useEffect, useState, type ReactNode } from "react";

import { BUTTON_SHAPE, BUTTON_SIZES } from "@/app/(landing)/buttons";
import { AuthSubmit } from "@/components/auth-submit";
import { Notice } from "@/components/ui/notice";
import { signExtensionIn } from "@/lib/autofill-extension";
import { cn } from "@/lib/cn";

import { startAppSignIn, type AppSignInState } from "./actions";
import { appLink, TARGET_NAMES, type SignInTarget } from "./target";

const INITIAL_STATE: AppSignInState = { code: null, paste: false, error: null };

/** The frame's second button (the consent page's Deny): a soft grey fill. */
const SECONDARY = cn(
  BUTTON_SHAPE,
  BUTTON_SIZES.lg,
  "text-ink w-full bg-ink/[0.06] transition-colors hover:bg-ink/[0.1]",
);

/**
 * Connect asks for the code; then the page opens the app's link, with no
 * code on screen and no link to copy, so nobody can talk a student into
 * sending one (docs/auth.md). Open HireLoop opens it again, a click
 * of its own for a browser that wants one. Only for HireLoop's admins (the
 * API's `paste`) and only when the app asked for one (`wantsCode`: the
 * page's `code=1`, which the app sends where no link can reach it), the
 * page shows the code too: an admin in the real app connects as a student
 * does.
 */
export function SignInForm({
  challenge,
  target,
  wantsCode = false,
  notYou,
}: {
  challenge: string;
  target: SignInTarget;
  wantsCode?: boolean;
  /** "Not you? Use another account" (page.tsx), shown only before Connect: once the app holds this
   *  account's session, signing the browser out changes nothing, and under the status it read as clutter. */
  notYou?: ReactNode;
}) {
  const [state, formAction, pending] = useActionState(startAppSignIn, INITIAL_STATE);
  const [said, setSaid] = useState<string | null>(null);
  const [handed, setHanded] = useState<{ error: string | null } | null>(null);
  const name = TARGET_NAMES[target];
  const paste = state.paste && wantsCode && target === "app";

  useEffect(() => {
    if (!state.code || paste) return;
    if (target === "app") return window.location.assign(appLink(state.code));
    void signExtensionIn(state.code).then((error) => setHanded({ error }));
  }, [state.code, paste, target]);

  if (state.code && target === "extension")
    return (
      <div className="mt-6" role="status">
        {!handed && <p className="text-body text-ink">Connecting…</p>}
        {handed && !handed.error && (
          <Notice Icon={CheckCircleIcon} tone="done">
            Connected. You can close this tab.
          </Notice>
        )}
        {handed?.error && <p className="text-label text-danger">{handed.error}</p>}
      </div>
    );

  if (state.code) {
    const code = state.code;
    const open = (
      <button
        type="button"
        className={SECONDARY}
        onClick={() => window.location.assign(appLink(code))}
      >
        Open HireLoop
      </button>
    );
    // Connected: Connect's own click opened the app's link (a browser opens another app only from a click on
    // the page, so Connect gets the code and opens the app in one press). The status is the app's `Notice` in
    // its `done` tone, holding the status alone, and the way to open the app again is the page's second button
    // under it, where Connect stood: as a text link inside the band it read as part of the status
    // (2026-11-23). The button is for a browser that asked first and was refused, or an app that didn't come
    // forward.
    if (!paste)
      return (
        <div className="mt-6 flex flex-col gap-3">
          <div role="status">
            <Notice Icon={CheckCircleIcon} tone="done">
              Connected. Go back to the app.
            </Notice>
          </div>
          {open}
        </div>
      );
    return (
      <div className="mt-6 flex flex-col gap-2.5">
        {open}
        <p className="text-note text-ink-meta mt-2">
          Paste this code into HireLoop on this computer. It works once, for 5 minutes.
        </p>
        <code className="text-label text-ink bg-surface-tint rounded-control px-3 py-2 break-all">
          {code}
        </code>
        <button
          type="button"
          className={SECONDARY}
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(code);
              setSaid("Copied.");
            } catch {
              setSaid("Couldn't copy. Select the code and copy it.");
            }
          }}
        >
          Copy Code
        </button>
        <p role="status" className="text-note text-ink-muted text-center empty:hidden">
          {said}
        </p>
      </div>
    );
  }

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-2.5">
      <input type="hidden" name="challenge" value={challenge} />
      <input type="hidden" name="app" value={target} />
      {state.error && (
        <p
          role="alert"
          className="text-label text-danger bg-danger-tint rounded-control flex items-start gap-2 px-3 py-2"
        >
          <WarningCircleIcon className="mt-px size-4 shrink-0" aria-hidden />
          {state.error}
        </p>
      )}
      <AuthSubmit pending={pending}>{pending ? "Connecting…" : "Connect"}</AuthSubmit>
      {/* The page hands this account to whatever opened it: a link someone sent must not. */}
      <p className="text-note text-ink-meta mt-1">
        Didn&apos;t start this in the {name}? Close this page.
      </p>
      {notYou}
    </form>
  );
}
