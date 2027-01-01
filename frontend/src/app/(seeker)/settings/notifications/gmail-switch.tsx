"use client";

import type { ReactNode } from "react";

import { Switch } from "@/components/shadcn/switch";
import { Button } from "@/components/ui/button";

export function GmailSwitch({
  id,
  title,
  line,
  checked,
  disabled,
  onChange,
  onConnect,
  children,
}: {
  id: string;
  title: string;
  line?: string;
  checked: boolean;
  disabled: boolean;
  onChange: (on: boolean) => void;
  onConnect?: () => void;
  children?: ReactNode;
}) {
  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p id={`${id}-title`} className="text-label text-ink font-semibold">
            {title}
          </p>
          {line && (
            <p id={`${id}-line`} className="text-note text-ink-meta">
              {line}
            </p>
          )}
        </div>
        {onConnect ? (
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={disabled}
            onClick={onConnect}
            aria-describedby={`${id}-title`}
          >
            Connect
          </Button>
        ) : (
          <Switch
            checked={checked}
            disabled={disabled}
            onCheckedChange={onChange}
            aria-labelledby={`${id}-title`}
            aria-describedby={line && `${id}-line`}
          />
        )}
      </div>
      {children}
    </li>
  );
}
