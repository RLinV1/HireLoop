"use client";

import { ArrowRightIcon, WarningCircleIcon } from "@phosphor-icons/react/ssr";
import Link from "next/link";
import { useActionState, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { TextAreaField } from "@/components/text-area-field";
import { Turnstile } from "@/components/turnstile";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { cn } from "@/lib/cn";

import { BUTTON_SHAPE, BUTTON_SIZES } from "./buttons";
import { joinWaitlist, type WaitlistState } from "./waitlist-actions";
import { REASON_MAX } from "./waitlist-request";

const INITIAL_STATE: WaitlistState = { sent: false, error: null, email: "", reason: "" };

const SENT = {
  confirm: {
    title: "Check Your Email",
    text: "Open the link we sent you to finish joining. If nothing comes in a few minutes, look in your spam folder.",
  },
  kept: {
    title: "We Have Your Request",
    text: "We can't email a confirm link today, but your request is saved.",
  },
  listed: { title: "You're on the List", text: "We'll email you when you're in." },
} as const;

export function WaitlistButton({
  size = "md",
  arrow = true,
  className,
}: {
  size?: keyof typeof BUTTON_SIZES;
  arrow?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        data-closes-menu
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className={cn(
          "primary-btn",
          BUTTON_SHAPE,
          BUTTON_SIZES[size],
          arrow && (size === "lg" ? "pr-2.5" : "pr-2"),
          className,
        )}
      >
        Join the Waitlist
        {arrow && (
          <span aria-hidden="true" className="primary-btn-arrow">
            <ArrowRightIcon weight="bold" />
            <ArrowRightIcon weight="bold" />
          </span>
        )}
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="gap-5 p-5 sm:max-w-xl sm:p-7">
          {open && <WaitlistForm onDone={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

function WaitlistForm({ onDone }: { onDone: () => void }) {
  const [state, formAction, pending] = useActionState(joinWaitlist, INITIAL_STATE);

  if (state.sent)
    return (
      <>
        <DialogHeader>
          <DialogTitle>{SENT[state.sent].title}</DialogTitle>
          <DialogDescription role="status">{SENT[state.sent].text}</DialogDescription>
        </DialogHeader>
        <Button size="lg" onClick={onDone}>
          Done
        </Button>
      </>
    );

  return (
    <>
      <DialogHeader>
        <DialogTitle className="text-xl font-semibold">Join the Waitlist</DialogTitle>
        <DialogDescription>
          HireLoop is invite-only for now. We&apos;ll email you when you&apos;re in.
        </DialogDescription>
      </DialogHeader>
      <form action={formAction} className="flex flex-col gap-4">
        <TextField
          id="waitlist-email"
          name="email"
          type="email"
          label="Email Address"
          autoComplete="email"
          placeholder="you@example.com"
          maxLength={100}
          required
          defaultValue={state.email}
        />
        <TextAreaField
          id="waitlist-reason"
          name="reason"
          label="Why Do You Want to Use HireLoop?"
          rows={3}
          style={{ resize: "none" }}
          placeholder="I'm graduating in May and applying to 20 jobs a week."
          maxLength={REASON_MAX}
          required
          defaultValue={state.reason}
        />
        <Turnstile action="waitlist" resetKey={state} quiet />
        {state.error && (
          <p
            role="alert"
            className="text-label text-danger bg-danger-tint rounded-control flex items-start gap-2 px-3 py-2"
          >
            <WarningCircleIcon className="mt-px size-4 shrink-0" aria-hidden />
            {state.error}
          </p>
        )}
        <div className="mt-1 flex flex-col-reverse items-center gap-4 sm:flex-row sm:justify-between">
          <ApprovedLink />
          <Button type="submit" size="lg" disabled={pending} className="w-full sm:w-auto">
            {pending ? "Joining…" : "Join the Waitlist"}
          </Button>
        </div>
      </form>
    </>
  );
}

export function ApprovedLink() {
  return (
    <p className="text-ink-meta text-sm">
      Already approved?{" "}
      <Link
        href="/signup"
        className="text-ink relative font-medium underline decoration-ink-meta/50 underline-offset-4 after:absolute after:-inset-x-2 after:-inset-y-3 after:content-[''] hover:decoration-current"
      >
        Create Your Account
      </Link>
    </p>
  );
}
