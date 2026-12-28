# Job site access comes with the install

## Why

Auto Apply opened nothing until the person found "Work on every job site" in the panel's Settings. Raymond asked for it to be on by default and not a setting (2026-12-27). Chrome grants an optional permission only in a click, so the only way to have it on is to make it a required one.

## What Changes

- `https://*/*` moves from the optional to the required host permissions. The checkbox and its messages go.
- Settings links to Auto Apply beside the profile and AI links.
- Signing in with a password asks for the website's address when it is on plain http, which the checkbox used to do.
- Forget server gives back only what was asked for at run time.
- The privacy policy, the store listing and the "blocked" message say so.

## Impact

- `extension/manifest.json`, `extension/src/popup/`, `extension/src/background.js`, `extension/src/queue.js`, the privacy page
- Risk: Chrome turns a store copy off on this update until the person accepts the new access once.
