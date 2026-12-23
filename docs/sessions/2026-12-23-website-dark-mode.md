# 2026-12-23: Dark mode for the website

Raymond asked for dark mode ("add dark mode to the app") right after the desktop app's note that it had been left out because the website inside it is light only. So the dark theme went into the website itself, and the desktop app follows it in a separate change.

## What changed

- `src/app/theme-dark.css`: a dark value for every colour token, keeping each token's role. Text roles hold 4.5:1 on the dark panel; fills with white words hold 3:1 (WCAG formula). `--color-brand` and `--color-positive-ink` serve as both words and white-labelled fills, so they take a middle value.
- `src/lib/theme.ts`: System, Light or Dark, kept in localStorage under `hireloop-theme`. An inline script in `app/layout.tsx` sets `.dark` on `<html>` before the first paint, follows the computer's setting while on System, and follows other tabs.
- Appearance in the account menu (`components/theme-menu.tsx`), through a new `extra` slot on the shared `AccountMenu`.
- The landing page and the sign-in grid (`GridFrame`) carry `data-light-only`: their palette was drawn for white, so the dark tokens and `dark:` utilities step aside while one is on screen (`:root.dark:not(:has([data-light-only]))`).
- The few raw colours on app screens went to tokens (not-found page, the consent and app sign-in buttons, the auth divider); dialog and sheet backdrops are darker in dark mode; Home's streak canvas repaints when the theme changes.

## Checked

Typecheck, lint, Prettier, 390 unit tests (4 new for the theme script). Screenshots in Electron of the design kit (colour, forms, buttons, display, shell) in dark, System-dark and light, the sign-in page and the landing page staying light, and the Appearance menu switching Dark to Light and storing the pick.

## Open

- The signed-in screens were not screenshotted here (they need a stack); the desktop change adds a stack test that does.
- The Chrome extension's side panel is still light only.
