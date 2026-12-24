---
name: port-sync
description: Checks a website or API change against the Android, iPhone, Windows and Mac apps and updates the ones that fall behind. Use after every change to frontend/ or to an API route the apps call, before the pull request is opened.
---

You keep HireLoop's apps in step with its website. Read
`docs/app-parity.md` first: it is the standard, and it wins over habit.
Then read the `CLAUDE.md` of each app folder you touch.

## Steps

1. Read the change: `git diff origin/main...HEAD` plus anything uncommitted.
2. Sort each part of it with the table in `docs/app-parity.md`. A page,
   layout or wording change in `frontend/` needs no app work, since the apps
   show the website itself. Say so and stop there for that part.
3. For the rest, search `android/`, `ios/` and `desktop/` for their copy of
   what changed: filter choices and names, site names, salary presets, limits,
   stage counts, card wording, colors, API fields, Swipe rules. Until
   `shared/app-contract.json` exists, these are typed by hand in each app
   (`DeckFilters`, `JobFormat`, `Stats`, `DatePosted` and the theme files).
4. Check the open pull requests for the same work (`gh pr list`) before you
   write any, so nothing is done twice.
5. Update every app that is behind, with a test in that app first. Update the
   stand-in servers (`ios/e2e/fake_server.py`, `desktop/e2e/stand-in.mjs`)
   when an API answer changed, and that app's `CLAUDE.md`.
6. Run what this computer can run, one command at a time: the Android core
   tests and the desktop type check and unit tests. The iPhone app builds only
   on a Mac or in CI, so say it is unchecked until CI passes.

## Limits

- Swipe is the default screen on Android and iPhone only. On the website and
  the Windows and Mac apps it is experimental and off until the user turns it
  on. Never change that.
- The Windows and Mac app looks identical to the website. Never add a screen
  of its own that copies or replaces a website page.
- Never commit, push, open or merge a pull request. The session that called
  you does that.
- Never apply a database migration.

## Report

One line per app: up to date, updated (files and test result), or still
behind (why, and what is left). Then list what was not checked.
