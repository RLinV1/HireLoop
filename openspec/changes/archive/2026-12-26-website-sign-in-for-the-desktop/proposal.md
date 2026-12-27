## Why

Google, LinkedIn and GitHub refuse to sign in inside an app's window, so in the
Windows and Mac app they opened the browser and signed that in instead. Raymond
asked for them to sign in to the app itself (2026-12-26).

## What Changes

- Pressing a provider in the desktop app opens the website's Connect page in
  the browser. Connect returns to the app, which is then signed in.
- `/app-session` can trade a sign-in code and its verifier, from Electron only.
- The installed app opens `hireloop://` links.

## Capabilities

### Modified Capabilities

- `account-sign-in`: the desktop app can sign in with a provider.

## Impact

`desktop/`, `frontend/src/app/app-session/` and docs. No API or database change.
