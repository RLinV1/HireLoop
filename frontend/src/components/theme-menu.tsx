"use client";

import { MoonIcon, SunIcon } from "@phosphor-icons/react/ssr";
import { useSyncExternalStore } from "react";

import {
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
} from "@/components/shadcn/dropdown-menu";
import { THEME_KEY, type Theme, defaultTheme, isDark, parseTheme } from "@/lib/theme";

/**
 * Appearance in the account menu (2026-12-23): System, Light or Dark. The
 * pick goes to this browser's localStorage and the page changes at once;
 * other tabs follow through the storage event (lib/theme.ts's THEME_SCRIPT
 * listens for it). System follows the computer's setting.
 */

const LABELS: Record<Theme, string> = { system: "System", light: "Light", dark: "Dark" };

const DARK_QUERY = "(prefers-color-scheme: dark)";

function read(): Theme {
  try {
    return parseTheme(localStorage.getItem(THEME_KEY)) ?? defaultTheme(navigator.userAgent);
  } catch {
    return defaultTheme(navigator.userAgent);
  }
}

/** Every subscriber hears a pick made here, since the storage event only reaches other tabs. */
const listeners = new Set<() => void>();

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function setTheme(theme: Theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // Storage blocked: the pick lasts until the page is reloaded.
  }
  const systemDark = window.matchMedia?.(DARK_QUERY).matches ?? false;
  document.documentElement.classList.toggle("dark", isDark(theme, systemDark));
  listeners.forEach((fn) => fn());
}

function subscribeDark(onChange: () => void) {
  const query = window.matchMedia?.(DARK_QUERY);
  query?.addEventListener("change", onChange);
  const stop = subscribe(onChange);
  return () => {
    query?.removeEventListener("change", onChange);
    stop();
  };
}

const readDark = () => isDark(read(), window.matchMedia?.(DARK_QUERY).matches ?? false);

export function useDark(): boolean {
  return useSyncExternalStore(subscribeDark, readDark, () => false);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, read, () => "light");
}

export function ThemeMenu() {
  const theme = useTheme();
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <span className="text-ink flex shrink-0">
          {theme === "dark" ? (
            <MoonIcon aria-hidden className="size-4" />
          ) : (
            <SunIcon aria-hidden className="size-4" />
          )}
        </span>
        Appearance
        <span className="text-ink-meta ml-auto pl-3">{LABELS[theme]}</span>
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent className="min-w-32">
        <DropdownMenuRadioGroup
          value={theme}
          onValueChange={(to) => setTheme(parseTheme(to) ?? theme)}
        >
          {(Object.keys(LABELS) as Theme[]).map((value) => (
            <DropdownMenuRadioItem key={value} value={value} closeOnClick>
              {LABELS[value]}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  );
}
