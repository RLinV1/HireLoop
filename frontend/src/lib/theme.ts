/**
 * Light or dark (2026-12-23). The student picks System, Light or Dark in the
 * account menu (components/theme-menu.tsx); System follows the computer's
 * setting. The pick is kept in this browser's localStorage, never sent to the
 * server, so the prerendered pages stay static and a shared computer keeps
 * each browser's own. THEME_SCRIPT runs in <head> before the first paint
 * (app/layout.tsx), so a dark page never flashes white.
 *
 * The palette is ../app/theme-dark.css. A page drawn for white only (the
 * landing page) carries data-light-only and stays light whatever is picked.
 */

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** The localStorage key. Changing it forgets every student's pick. */
export const THEME_KEY = "hireloop-theme";

/** Anything stored that is not one of the three is System. */
export function parseTheme(value: unknown): Theme {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value)
    ? (value as Theme)
    : "system";
}

/** Whether the page draws dark, for a pick and the computer's setting. */
export function isDark(theme: Theme, systemDark: boolean): boolean {
  return theme === "dark" || (theme === "system" && systemDark);
}

/**
 * Sets `.dark` on <html> from the stored pick before the first paint, and
 * follows the computer's setting while the pick is System. Plain ES5 with no
 * imports, since it is inlined as a string. A browser that blocks
 * localStorage (private modes) is treated as System.
 */
export const THEME_SCRIPT = `(function(){var d=document.documentElement,m=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)");function t(){try{return localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){return null}}function a(){var v=t();var k=v==="dark"||v==="light"?v:"system";d.classList.toggle("dark",k==="dark"||(k==="system"&&!!m&&m.matches))}a();if(m&&m.addEventListener)m.addEventListener("change",a);window.addEventListener("storage",function(e){if(e.key===${JSON.stringify(THEME_KEY)})a()})})()`;
