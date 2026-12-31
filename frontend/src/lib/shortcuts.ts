export type ShortcutKey = {
  key: string;
  repeat: boolean;
  altKey: boolean;
  ctrlKey: boolean;
  metaKey: boolean;
};

export type Shortcut = "next" | "previous" | "save" | "apply" | "dismiss" | "search" | "help";

const KEYS: Record<string, Shortcut> = {
  j: "next",
  k: "previous",
  s: "save",
  a: "apply",
  x: "dismiss",
  "/": "search",
  "?": "help",
};

const BUSY = "input, textarea, select, [role=dialog], [role=menu], [role=listbox]";

export function isBusy(target: Element | null, also = ""): boolean {
  if (!target) return false;
  return (
    (target as HTMLElement).isContentEditable === true ||
    target.closest(also ? `${BUSY}, ${also}` : BUSY) !== null
  );
}

export function shortcutOf(event: ShortcutKey): Shortcut | null {
  if (event.altKey || event.ctrlKey || event.metaKey) return null;
  const shortcut = KEYS[event.key.toLowerCase()] ?? null;
  if (event.repeat && shortcut !== "next" && shortcut !== "previous") return null;
  return shortcut;
}

export function rowAfter(
  way: "next" | "previous",
  { focused, last, count }: { focused: number; last: number | null; count: number },
): number | null {
  if (count === 0) return null;
  const step = way === "next" ? 1 : -1;
  const to = focused >= 0 ? focused + step : last === null ? 0 : way === "next" ? last : last - 1;
  return Math.min(Math.max(to, 0), count - 1);
}
