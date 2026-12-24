# The desktop app is the website

## Changed

- The desktop window is the website, full size. Its own top bar, sign-in, Swipe and Statistics are gone, with the API client and filters behind them.
- `GET /api/auto-apply-counts` on the website gives the tray its counts through the website's own sign-in.
- Linux packages and autostart, crash recovery, the maximized window, build-tool security overrides and the tray's failure line come from the open desktop pull requests this one replaces (242, 244, 246, 249, 250, 266, 279 and 298).

## Decisions (Raymond, 2026-12-24)

- The desktop app and the website look identical. Swipe is experimental on both and the default only on phones.

## Left

- Installed copies ask for the website's address and one more sign-in.
- Google sign-in still opens the browser.
- Not tried by a person on a real Mac or Linux desktop.
