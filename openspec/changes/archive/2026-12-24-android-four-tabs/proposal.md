## Why

Raymond: "the swipe is default on the mobile app and is the main screen", "the bottom tabs should be how we go to different views", "mobile view is swipe, auto apply features, documents, profile", "simplicity is the best". The app opened on the whole website, with Swipe and Statistics beside it, and had no way to see or change how Auto Apply finishes a job.

## What Changes

- Four bottom tabs: Swipe (the main screen, opened at sign-in), Auto Apply, Documents, Profile.
- Auto Apply: Submit for me and Tick terms boxes, the website's Settings > Auto Apply, then the statistics, which were a tab of their own.
- Documents and Profile: the website's Resumes and Profile pages, an in-app view each; Profile has who is signed in and Sign out above it.
- Back on any tab but Swipe goes to Swipe.

Pull request: `feat(android): Swipe first, with Auto Apply, Documents and Profile tabs`.

## Impact

- `android/app/.../ui/` (HireLoopApp, AutoApplyScreen, ProfileScreen, StatsScreen, WebScreen), `AppViewModel`, `core/HireLoopApi` and `Models`, emulator tests, README and CLAUDE.md.
