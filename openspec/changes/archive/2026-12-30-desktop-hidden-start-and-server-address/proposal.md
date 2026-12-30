## Why

Two desktop bugs from the 2026-12-30 audit. After Change Server (no server saved), the next Windows login started the app hidden with no tray icon, so it ran with nothing on screen. Pasting a page's address from the browser (`https://host/jobs`) was checked at `/jobs/api/session` and refused as "isn't a HireLoop website", which is the address the form asks for.

## What Changes

- A login start shows the window when no server is saved.
- A pasted page address is checked as typed, then at its origin; a site served under a path keeps its path.
- Stale words in the app's description, comments and `desktop/CLAUDE.md` now say Mac, Windows and Linux, and that installers ship with each release.

## Impact

`desktop/` only.
