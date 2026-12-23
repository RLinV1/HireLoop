# 2026-12-22: HireLoop for Mac and Windows

Branch `feat/desktop-app`. OpenSpec change `desktop-app`.

Raymond asked to "start working on the mac app and the windows app".

## What changed

- New `desktop/`: one Electron and TypeScript app for macOS and Windows, with the Android app's scope: the HireLoop tab (the website in a view), Swipe (right queues for auto apply, left skips, Undo; buttons, arrow keys, drag; Date Posted) and Statistics. It never fills or submits an application; a link opens Auto Apply in the browser, where the extension is.
- `.github/workflows/desktop.yml`: type check, Prettier, unit tests, end-to-end tests of the built app (Playwright against `desktop/e2e/stand-in.mjs`), unsigned packages and a start of the packaged app, on macOS, Windows and Linux runners. The Mac and Windows packages are the run's artifacts.
- `ci.yml` audits `desktop/`'s lockfile; Release Please writes the version into `desktop/package.json` and its lockfile.

## Decisions

- Electron over Tauri: one codebase, and Playwright drives Electron on all three runners, so the tests run on the system they are for. Tauri's WebDriver doesn't run on macOS.
- Same API routes and rules as the Android app; `src/core` is a TypeScript port of `android/core` with the Android audit's lessons built in (an unreadable answer is an error, a refused refresh goes back to sign-in, Undo offline keeps the undo).
- Tokens never leave the main process. The window is served from `hireloop-app://` with a CSP that allows no inline style, so styles are set through `el.style`.
- Linux keeps the session in memory only: Electron's Linux fallback key protects nothing, and Linux isn't shipped.
- Unsigned packages; the Mac app is ad-hoc signed so Apple silicon runs it. Signing needs paid certificates (`desktop/CLAUDE.md`, Open).

## Learned the hard way

- Electron's `session.fetch` throws "Redirect was cancelled" for `redirect: "manual"` instead of returning the 3xx; the client reads that as a redirect.
- Playwright waits forever for a navigation the app stopped (`will-navigate`); the tests click those links from the page instead.
- Electron's spell checker downloads dictionaries from Google on Windows and Linux; it is off there.
- The root `.gitignore` ignores every `build/` folder, so the icon lives in `desktop/assets/`.

## Pick up

- Run the packages on a real Mac and Windows PC: Gatekeeper and SmartScreen's first-run prompts, the Keychain prompt, a server on another machine, saving a file from the website.
- Next: a person's run on a real Mac and Windows PC (above).

## Follow-up: tests against the real stack

Branch `test/desktop-against-stack`. `desktop/e2e/stack.spec.ts` drives the app against the Compose stack, seeded by `android/e2e/seed.py`, in `.github/workflows/desktop-stack.yml`. It checks the app against what the API itself answers (job ids from the card's `data-job`), so it doesn't depend on the seed's company names or the order of tied matches. The seed belongs to the Android tests; the workflow runs when it changes, so a change there that breaks these shows up.

## Follow-up: menu bar icon and notifications

Branch `feat/desktop-tray-notifications`. A menu bar (Mac) or notification area (Windows) icon shows the queue and how many jobs need the applicant, opens any screen, and holds the Notify Me switch. A background look at the applications list (every ten minutes, on focus, after a swipe right) sends a notification when the number that need the applicant goes up; the Mac's Dock badge shows it. Only the rise is announced, so a job that keeps needing them isn't repeated, and the first look after sign-in announces nothing. The decision is `src/core/alerts.ts`, unit tested; the end-to-end test checks the Dock badge on the Mac runner.

## Follow-up: deck filters

Branch `feat/desktop-deck-filters`. A Filters button beside Date Posted opens Workplace, Job Type, Experience and Sponsors Visas, the Jobs page's own options, sent to the matches route as the Jobs page sends them. The choice is kept in `settings.json`; anything there that isn't an option is dropped when read.

## Follow-up: a window left on an unplugged monitor

Branch `fix/desktop-window-on-screen`. The window reopens where it was last only when its title bar is still on a screen (`src/core/window-bounds.ts`); otherwise the system places it, so a window last seen on a monitor that's gone never opens out of reach.

## Follow-up: Open at Login and screen readers

Branch `feat/desktop-login-and-dark-mode`. Raymond said to keep working after the first five PRs were ready ("Fine by me keep working"), with the builds unsigned. The tray menu has Open at Login (the system's login item; installed app only; on Windows it starts hidden in the notification area), and the Swipe screen tells a screen reader each new card and names its keys. Dark mode was looked at and left out: the website in the HireLoop tab has no dark theme, and a dark frame around a light site reads worse than all light.

## Follow-up: dark mode (Dec 23)

Raymond asked for dark mode after the note above, so the website got a dark theme of its own (`docs/sessions/2026-12-23-website-dark-mode.md`, PR #233) and the desktop app follows it: View > Appearance (System, Light, Dark) sets `nativeTheme.themeSource`, the app's screens switch palette, and the website follows on its default. The stack test turns the app dark, signs in to the website and pictures its main screens (artifact `desktop-stack-screens`).

