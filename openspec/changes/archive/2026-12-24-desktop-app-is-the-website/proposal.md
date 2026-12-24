## Why

The desktop app must look identical to the website, with swiping experimental on both. Its own Swipe and Statistics screens were copies that every website change had to be ported to.

## What Changes

- The desktop window is the website, full size. The app's top bar, Swipe, Statistics and sign-in screens are removed.
- The first start asks for the website's address. Sign-in is the website's own page, and the app stores no token.
- The tray icon and notifications read the queue's counts from a new website route, `GET /api/auto-apply-counts`.
- The app ships for Linux too, opens at login there, comes back maximized, recovers from a crash and says when its look failed.

## Impact

- `desktop/`, `frontend/src/app/api/auto-apply-counts/`. No API or database change.
- Installed copies ask for the website's address and one more sign-in after the update.
