# 2026-12-22: Android app, server unreachable and session ended

Branch `fix/android-offline-and-sign-out`. Raymond asked for more work on the Android app, in rounds (plan, implement, test, security audit, fixes), merged once CI is green.

## What changed

- Launch with a saved session and no server: a "Can't reach HireLoop" screen keeps the session (Try again, Sign out) instead of the sign-in screen.
- A refused refresh token sends the app back to sign-in once ("Your session ended. Sign in again."), through `HireLoopApi`'s `onSignedOut`.
- `HireLoopApi`: network failures are `Unreachable` with one sentence; an answer it can't decode is an `ApiException`, not a crash.
- Undo that can't reach the server stays, to try again.
- Sign-in password in `remember`, not `rememberSaveable`.
- Security audit of the change: an old client's late request could read the next sign-in's tokens from the shared store and send them to the old server. `ClientSessionStore` retires each client's view of the store.

## Tests

- `core`: unit tests for each of the above (`HireLoopApiTest`, `SwipeDeckTest`).
- Emulator: `SessionTest` (unreachable at launch with Try again and Sign out; a session the server ends).

## Left

- Rotation recreates the activity and reloads the HireLoop tab's page.
- Statistics leave out the In progress stage.
- Back on the Swipe and Statistics tabs closes the app.

## Pick up

`./gradlew :core:test -Phireloop.coreOnly=true` from `android/`. The app itself builds only in CI here (no Google Maven in this sandbox).
