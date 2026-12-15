## Why

Raymond wants to use HireLoop from his phone: check his application statistics, and go through matches by swiping, right to add a job to the auto-apply queue and left to skip it. Applying stays in the extension.

## What Changes

- New `android/` folder: a Kotlin and Jetpack Compose app. It signs in like the extension, deals the applicant's auto-apply matches as cards (right queues, left skips, Undo takes back the last swipe) and shows statistics worked out from the applications list.
- Backend: `POST /applicants/{id}/applications/{job_id}/pass` saves a job as skipped, so the matches leave it out, and `DELETE` on the same path undoes it. No migration (`skipped` is an existing stage).
- CI: `.github/workflows/android.yml` runs the app's unit tests and builds a debug APK as the run's artifact.
- The app's first tab, HireLoop, shows the whole HireLoop website in an in-app view, so every web app screen is on the phone (Raymond: "it should have the same thing as the regular app"). Other sites open in the phone's browser.
- The swipe deck keeps to the Jobs page's two-week window (from `main`) and has its Date Posted choices: Past 24 Hours, Past 3 Days, Past Week, Past 2 Weeks.

Out of scope: filling or submitting applications on the phone, deck filters beyond Date Posted, signing the website in with Google inside the app, company logos, a store listing or release signing.

Pull request: `feat(android): companion app with job swiping and statistics`.

## Impact

- Android: `android/` (new).
- Backend: `app/auto_apply/queries.py`, `pipeline.py`, `app/routers/auto_apply.py`, tests.
- CI and docs: `.github/workflows/android.yml`, `docs/ci.md`, root `CLAUDE.md`, `README.md`, `CONTRIBUTING.md`.
