## Why

Website fixes were not reaching the Android, iPhone, Windows and Mac apps. Each app keeps its own typed copy of the website's filters, names and counting rules, and nothing says who updates them. Raymond asked for a standard that keeps the apps in sync, and for an agent that checks every website change and updates the apps.

## What Changes

- `docs/app-parity.md`: where each kind of change goes, which apps may differ (Swipe is the default on phones only; the desktop app looks identical to the website) and what a pull request must do.
- `.claude/agents/port-sync.md`: the agent that checks a website change against each app and updates the ones behind.
- `CLAUDE.md`: run that agent after every website change.

## Impact

Documentation and agent instructions only. The shared list, the shared examples and the App parity check the standard names come in the next changes.
