## Why

The Desktop App tab under Auto Apply described a Mac app HireLoop does not have, with a download that never opened. The real desktop app could only be found in GitHub's build files.

## What Changes

- Home recommends the desktop app with a slim card that opens `/desktop`.
- `/desktop` says what the app does and offers its installers for Mac, Windows and Linux. The old addresses lead there and the Auto Apply tab goes.
- Each release attaches the installers under fixed names, so the page always links to the newest.

## Impact

Home, Auto Apply's tabs, `next.config.ts`, `.github/workflows/release.yml`. The links have no file behind them until the first release after this change.
