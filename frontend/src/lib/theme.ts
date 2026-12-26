/**
 * Light or dark (2026-12-23). The student picks System, Light or Dark in the
 * account menu (components/theme-menu.tsx); System follows the computer's
 * setting. With no pick a browser draws Light, and HireLoop's apps, whose own
 * screens follow the device, draw as System. The pick is kept in this browser's localStorage, never sent to the
 * server, so the prerendered pages stay static and a shared computer keeps
 * each browser's own. THEME_SCRIPT runs in <head> before the first paint
 * (app/layout.tsx), so a dark page never flashes white.
 *
 * The palette is ../app/theme-dark.css. A page kept light (the landing page,
 * the sign-in pages, onboarding) carries data-light-only and stays light whatever is picked.
 */

export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

/** The localStorage key. Changing it forgets every student's pick. */
export const THEME_KEY = "hireloop-theme";

/** Anything stored that is not one of the three is no pick. */
export function parseTheme(value: unknown): Theme | null {
  return typeof value === "string" && (THEMES as readonly string[]).includes(value)
    ? (value as Theme)
    : null;
}

const APP_WEB_VIEW = /Electron\/|; wv\)|AppleWebKit(?!.*(Safari|Chrome)\/)/;

export function inHireLoopApp(userAgent: string): boolean {
  return APP_WEB_VIEW.test(userAgent);
}

export function defaultTheme(userAgent: string): Theme {
  return inHireLoopApp(userAgent) ? "system" : "light";
}

/** Whether the page draws dark, for a pick and the computer's setting. */
export function isDark(theme: Theme, systemDark: boolean): boolean {
  return theme === "dark" || (theme === "system" && systemDark);
}

/**
 * Sets `.dark` on <html> from the stored pick before the first paint, and
 * follows the computer's setting while the pick is System. Plain ES5 with no
 * imports, since it is inlined as a string. A browser that blocks
 * localStorage (private modes) is treated as no pick.
 */
export const THEME_SCRIPT = `(function(){var d=document.documentElement,m=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)");function t(){try{return localStorage.getItem(${JSON.stringify(THEME_KEY)})}catch(e){return null}}function a(){var v=t();var k=v==="dark"||v==="light"||v==="system"?v:${APP_WEB_VIEW}.test(navigator.userAgent)?"system":"light";d.classList.toggle("dark",k==="dark"||(k==="system"&&!!m&&m.matches))}a();if(m&&m.addEventListener)m.addEventListener("change",a);window.addEventListener("storage",function(e){if(e.key===${JSON.stringify(THEME_KEY)})a()})})()`;
