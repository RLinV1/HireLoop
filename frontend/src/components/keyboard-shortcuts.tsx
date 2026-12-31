"use client";

import { useEffect, useEffectEvent, useId, useRef, useState } from "react";

import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/shadcn/dialog";
import { Switch } from "@/components/shadcn/switch";
import { SHORTCUTS_KEY } from "@/lib/local-drafts";
import { isBusy, rowAfter, shortcutOf } from "@/lib/shortcuts";
import { storedChoice } from "@/lib/stored-choice";

const [useShortcuts, setShortcuts] = storedChoice(SHORTCUTS_KEY, ["on", "off"], "on");

const ROW = "[data-shortcut-row]";

const MOVES = [
  ["J", "Next"],
  ["K", "Previous"],
  ["Enter", "Open"],
];
const JOB_KEYS = [
  ["S", "Save"],
  ["A", "Apply"],
  ["X", "Not Interested"],
];
const PAGE_KEYS = [
  ["/", "Search"],
  ["?", "Show this list"],
];

function shown<T extends Element>(selector: string, within: ParentNode = document): T[] {
  return [...within.querySelectorAll<T>(selector)].filter((el) => el.getClientRects().length > 0);
}

function buttonFor(name: string): HTMLElement | undefined {
  const row = document.activeElement?.closest(ROW);
  const own = row && shown<HTMLElement>(`[data-shortcut="${name}"]`, row)[0];
  if (own) return own;
  if (row && !row.hasAttribute("data-current")) return undefined;
  return shown<HTMLElement>(`[data-shortcut="${name}"]`).find((el) => !el.closest(ROW));
}

export function KeyboardShortcuts({ jobs = false }: { jobs?: boolean }) {
  const on = useShortcuts() === "on";
  const [open, setOpen] = useState(false);
  const last = useRef<number | null>(null);
  const labelId = useId();

  function move(way: "next" | "previous") {
    const rows = shown<HTMLElement>(ROW);
    const focused = rows.findIndex((row) => row.contains(document.activeElement));
    const to = rowAfter(way, { focused, last: last.current, count: rows.length });
    if (to === null) return;
    last.current = to;
    rows[to].querySelector<HTMLElement>('a[href]:not([tabindex="-1"])')?.focus();
    rows[to].scrollIntoView({ block: "center" });
  }

  const press = useEffectEvent((event: KeyboardEvent) => {
    if (!on || event.defaultPrevented || isBusy(event.target as Element | null)) return;
    const shortcut = shortcutOf(event);
    if (!shortcut) return;
    if (shortcut === "next" || shortcut === "previous") move(shortcut);
    else if (shortcut === "help") setOpen(true);
    else if (shortcut === "search") {
      const field = shown<HTMLInputElement>('input[type="search"]')[0];
      if (!field) return;
      field.focus();
      field.select();
    } else {
      const button = jobs ? buttonFor(shortcut) : undefined;
      if (!button) return;
      const row = button.closest(ROW);
      if (row) last.current = shown(ROW).indexOf(row);
      button.click();
    }
    event.preventDefault();
  });

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => press(event);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="bg-panel rounded-control text-label text-ink shadow-panel focus-visible:ring-brand-ring sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus-visible:ring-2 focus-visible:outline-none"
      >
        Keyboard Shortcuts
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Keyboard Shortcuts</DialogTitle>
            <DialogDescription>
              {jobs
                ? "Move to a job first, then press a key to act on it."
                : "Move through your applications without the mouse."}
            </DialogDescription>
          </DialogHeader>
          <DialogBody>
            <dl className="flex flex-col gap-2">
              {[...MOVES, ...(jobs ? JOB_KEYS : []), ...PAGE_KEYS].map(([key, does]) => (
                <div key={key} className="flex items-center justify-between gap-4">
                  <dt className="text-body text-ink">{does}</dt>
                  <dd>
                    <kbd className="border-border-surface bg-panel rounded-control text-note text-ink inline-flex min-w-7 justify-center border px-2 py-0.5">
                      {key}
                    </kbd>
                  </dd>
                </div>
              ))}
            </dl>
            <div className="border-border-subtle flex items-center justify-between gap-4 border-t pt-4">
              <span id={labelId} className="text-label text-ink">
                Use Keyboard Shortcuts
              </span>
              <Switch
                checked={on}
                onCheckedChange={(next) => setShortcuts(next ? "on" : "off")}
                aria-labelledby={labelId}
              />
            </div>
          </DialogBody>
        </DialogContent>
      </Dialog>
    </>
  );
}
