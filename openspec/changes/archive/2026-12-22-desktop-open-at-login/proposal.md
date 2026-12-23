## Why

The desktop app's notifications only come while it runs, so an applicant who doesn't start it after signing in to their computer misses them. A screen reader user on the Swipe screen also had no word when a new card came up.

## What Changes

- Open at Login in the tray menu: the system's own login item for the installed app on a Mac or Windows. On Windows the login start waits in the notification area.
- The Swipe screen says each new top card to a screen reader once, and its buttons name their keys.

Pull request: `feat(desktop): Open at Login and screen reader support on Swipe`.

## Impact

- `desktop/src/main/tray.ts`, `main.ts`, the Swipe screen, an end-to-end check, docs.
