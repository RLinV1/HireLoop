## Why

Raymond asked for people to see what each release brings. He first asked for a popup, then changed it (2026-12-28): an icon beside the question mark that opens a changelog of the releases, compact, with only the key changes, in words any user understands. `CHANGELOG.md` is made of commit titles, which are written for developers.

## What Changes

- A confetti icon beside Help in the top bar, and a **What's New** row in the account menu, open a panel listing the releases, newest first, with a few short lines each.
- Each feature pull request carries one plain `What's New:` line in its description. The Versions check fails without it.
- The Release workflow collects those lines into the app before each release.

## Impact

- `frontend/src/app/(seeker)/`: `whats-new.tsx`, the top bar and the account menu.
- `frontend/src/lib/whats-new.json`, `.github/scripts/whats-new.mjs`, the Release and Versions workflows.
- No migration, no API change and no new outbound call: the text ships inside the build.
