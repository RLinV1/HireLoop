## Why

Three extension bugs left state wrong:

- Loading the page script again while a fill ran (the keyboard shortcut) replaced the frame's Submit for me handler with one that never submits, so a queued job sat at Ready.
- A submit the server couldn't track lost its pending entry, so the next page load never tried again.
- Signing out left Workday tabs marked as followed, so every reload there filled again and showed a Sign in error.

## What Changes

- The running fill registers the queue's Submit handler, after its one-fill-at-a-time check.
- A failed tracking puts the pending submit back, unless a newer one replaced it or the person signed out.
- Sign-out also forgets followed Workday tabs.

No spec change: these restore behavior the specs already describe.

## Impact

- `extension/src/content/main.js`, `extension/src/background.js`, tests in `extension/test/`.
