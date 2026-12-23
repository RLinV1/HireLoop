// Light or dark (2026-12-23). View > Appearance picks System, Light or Dark
// and sets the theme the whole app reports (Electron's nativeTheme), so the
// app's own screens and the HireLoop website inside it follow the same pick.
// The website's own Appearance choice, made in its account menu, still wins
// inside the HireLoop tab; on its default, System, it follows this one.

export const APPEARANCES = ["system", "light", "dark"] as const;
export type Appearance = (typeof APPEARANCES)[number];

export const APPEARANCE_LABELS: Record<Appearance, string> = {
  system: "System",
  light: "Light",
  dark: "Dark",
};

/** Anything stored that isn't one of the three is System. */
export function parseAppearance(value: unknown): Appearance {
  return typeof value === "string" && (APPEARANCES as readonly string[]).includes(value)
    ? (value as Appearance)
    : "system";
}

/** The window's color before a page paints, matching each theme's canvas. */
export function backgroundFor(dark: boolean): string {
  return dark ? "#0f1117" : "#fcfcfc";
}
