## Why

Raymond: "the mobile app is the only one with the swipe feature. Though we can add it to the main app as a exprimental that users need to tick on in settings." The desktop app showed its Swipe tab to everyone.

## What Changes

- The Swipe tab, the Go menu's Swipe and the tray's Swipe on Matches show only while the website's Settings > Experimental Features > Swipe is on; off, the app opens on the HireLoop tab.
- The setting is read at sign-in, at start, when the window comes to the front and when the HireLoop tab is left.

Pull request: `feat(desktop): Swipe behind the website's Experimental Features`.

## Impact

- `desktop/src/core/api.ts`, `main/main.ts`, `main/tray.ts`, `preload`, `shared/ipc.ts`, `renderer/app.ts`, the stand-in and both e2e suites, README and CLAUDE.md.
