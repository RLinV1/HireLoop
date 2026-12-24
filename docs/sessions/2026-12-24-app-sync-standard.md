# A standard that keeps the apps in sync

## Changed

- `docs/app-parity.md`, the `port-sync` agent and a rule in `CLAUDE.md`.

## Decisions (Raymond, 2026-12-24)

- An agent checks every website change and updates the other apps.
- Swipe is the default on Android and iPhone only. It is experimental on the website and the desktop app.
- The desktop app looks identical to the website, so it will lose its own Swipe and Statistics screens.
- Filter choices and names come from the server instead of generated code: a new choice then needs no new app version.

## Left

- Build `shared/app-contract.json`, `GET /app-contract`, `shared/parity-cases.json` and the App parity check.
- Land the open Android and iPhone pull requests, then move those apps onto the shared list.
- Rework the desktop app. Pull requests 244, 246, 250 and 266 improve screens it will lose.
- The agent has not been tried on a real change.
