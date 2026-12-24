"use client";

import { EyeIcon, EyeSlashIcon } from "@phosphor-icons/react/ssr";
import { useState, type ComponentProps } from "react";

import { cn } from "@/lib/cn";

export function PasswordBox({ className, ...input }: ComponentProps<"input">) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeSlashIcon : EyeIcon;
  return (
    <div className="relative">
      <input
        {...input}
        type={visible ? "text" : "password"}
        autoCapitalize="none"
        spellCheck={false}
        className={cn(className, "pr-11 [&::-ms-reveal]:hidden")}
      />
      <button
        type="button"
        aria-label={visible ? "Hide password" : "Show password"}
        aria-controls={input.id}
        disabled={input.disabled}
        onClick={() => setVisible((v) => !v)}
        className="text-ink-meta hover:text-ink focus-visible:ring-brand-ring rounded-control absolute inset-y-0 right-0 flex w-11 items-center justify-center focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50"
      >
        <Icon aria-hidden className="size-5" />
      </button>
    </div>
  );
}
