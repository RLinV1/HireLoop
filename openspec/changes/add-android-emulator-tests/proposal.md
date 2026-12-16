## Why

The Android app's only checks were `core`'s unit tests and a debug APK
build. Nothing had run the app itself, so a screen that crashes, a swipe
that doesn't reach the server, or a sign-in that fails on a device would
pass CI.

## What Changes

- Instrumented UI tests in `android/app/src/androidTest/` that drive the
  app on an Android emulator: sign-in, swiping right and left and Undo,
  Date Posted, the Statistics tab, and the HireLoop tab's website.
- A workflow, `android-emulator.yml`, that starts the Compose stack, seeds
  it with a few postings and throwaway accounts (`android/e2e/seed.py`),
  and runs the tests against it.
- A few `testTag`s on the Swipe and Statistics screens so the tests can find
  the card and the counts.
- Fixes for bugs the tests find.

## Capabilities

None: this is tests and CI. A fix brings the app back to what it was meant
to do.

## Impact

- `android/`, `.github/workflows/`, `docs/ci.md`. No API, migration or
  website change. Test dependencies only (`androidx.test`, Compose UI
  test, Espresso Web).
