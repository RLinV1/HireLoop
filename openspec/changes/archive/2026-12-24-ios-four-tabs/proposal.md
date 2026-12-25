## Why

Raymond: "the swipe is default on the mobile app and is the main screen", "the bottom tabs should be how we go to different views", "mobile view is swipe, auto apply features, documents, profile", "simplicity is the best". The iOS app had HireLoop (the whole website), Swipe and Statistics, and no way to see or change how Auto Apply finishes a job.

## What Changes

- Four tabs, the same as Android's: Swipe (first, shown at sign-in), Auto Apply, Documents, Profile.
- Auto Apply: Submit for me and Tick terms boxes over the statistics.
- Documents and Profile: the website's Resumes and Profile pages, a view each; Profile has Sign out above it.

Pull request: `feat(ios): Swipe first, with Auto Apply, Documents and Profile tabs`.

## Impact

- `ios/HireLoop/` (HireLoopApp, AppModel, AutoApplyView, ProfileView, WebTab, WebHolder), `HireLoopCore` (API and model), the UI tests and their stand-in server, README and CLAUDE.md.
