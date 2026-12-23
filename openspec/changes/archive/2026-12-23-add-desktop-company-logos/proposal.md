## Why

The Android app draws each company's logo on the deck's cards (from the
user's own server, `GET /company-logos/{domain}`), but the desktop app shows
only the company's name. `desktop/CLAUDE.md` listed logos as open.

## What Changes

- `HireLoopApi.logo(domain)` asks the user's server for the icon it keeps,
  with no token and no redirect; the domain must match the server's own
  pattern, and only the six image types the server sends, up to 512 KB,
  are read.
- `core/logos.ts`: a session cache in the main process (200 domains, a miss
  kept too, a failed request asked again, emptied at sign-out), handing the
  window a `data:` URL over a new `hireloop:logo` channel.
- The card gets a company tile: the first letter, replaced by the logo once
  it loads.
- Tests: unit tests for the client and the cache, an end-to-end test
  against the stand-in, and a check in the real-stack tests (the seed
  already keeps logos).

## Impact

- `desktop/src/core/api.ts`, `models.ts`, `logos.ts`, `job-format.ts`,
  `desktop/src/main/main.ts`, `src/shared/ipc.ts`, `src/preload/preload.ts`,
  `src/renderer/app.ts`, `styles.css`, tests, `desktop/CLAUDE.md`.
