"use client";

import { MoonIcon, SunIcon } from "@phosphor-icons/react/ssr";

import { setTheme, useDark } from "@/components/theme-menu";
import { cn } from "@/lib/cn";

export function ThemeButton({ className }: { className?: string }) {
  const dark = useDark();
  const Icon = dark ? SunIcon : MoonIcon;
  const label = dark ? "Use Light Theme" : "Use Dark Theme";
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className={cn(
        "text-ink hover:bg-hover focus-visible:ring-brand-ring inline-flex size-11 shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:ring-2 focus-visible:outline-none sm:size-10",
        className,
      )}
    >
      <Icon aria-hidden className="size-5" />
    </button>
  );
}
