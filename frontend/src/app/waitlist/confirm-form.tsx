"use client";

import { WarningCircleIcon } from "@phosphor-icons/react/ssr";
import { useActionState } from "react";

import { Button, ButtonLink } from "@/components/ui/button";

import { confirmWaitlist, type ConfirmState } from "./actions";

const INITIAL_STATE: ConfirmState = { done: false, error: null };

export function ConfirmForm({ token }: { token: string }) {
  const [state, formAction, pending] = useActionState(confirmWaitlist, INITIAL_STATE);

  if (state.done)
    return (
      <div className="mt-6" role="status">
        <p className="text-body text-ink">
          You&apos;re on the list. We&apos;ll email you when you&apos;re in.
        </p>
        <ButtonLink href="/" size="lg" className="mt-6">
          Back to HireLoop
        </ButtonLink>
      </div>
    );

  return (
    <form action={formAction} className="mt-6 flex flex-col gap-4">
      <input type="hidden" name="token" value={token} />
      {state.error && (
        <p
          role="alert"
          className="text-label text-danger bg-danger-tint rounded-control flex items-start gap-2 px-3 py-2"
        >
          <WarningCircleIcon className="mt-px size-4 shrink-0" aria-hidden />
          {state.error}
        </p>
      )}
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Joining…" : "Confirm My Email"}
      </Button>
    </form>
  );
}
