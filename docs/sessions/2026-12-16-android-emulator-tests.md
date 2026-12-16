# 2026-12-16: The Android app on an emulator in CI

Raymond asked whether the Android app had been tested on a device (it had
not: only `core`'s unit tests and an APK build), then: "Add emulator tests".

## What changed

- `android/app/src/androidTest/`: Compose UI tests that drive the real app
  on an Android 14 emulator against a real HireLoop stack. Sign-in (wrong
  password, the session across a relaunch, Sign out),
  swiping right and left and Undo, the queue and skip buttons, Past 3
  Days, the Statistics tab's counts before and after a swipe, and the
  HireLoop tab signing in to the website.
- `android/e2e/seed.py`: imports a small feed of Greenhouse postings and
  signs up a throwaway applicant made in the job; the password never leaves
  the run.
- `.github/workflows/android-emulator.yml`: the stack (no `jobs` service),
  the seed, and the tests on `reactivecircus/android-emulator-runner`.
- `testTag`s on the swipe card and the Statistics tiles and rows.

## Still needs a real phone

Installing the APK, Google sign-in, picking and saving files, and reaching
a server on another machine.

## Checked

- The first run stopped at the seed: the API has no company signup yet
  (403), so the company-account sign-in test was dropped.
- The website tab test then failed in some runs. The emulator's own Pixel
  launcher had stopped responding and its "isn't responding" dialog held
  the focus Espresso Web waits for. The job now uses the plain AOSP image
  and hides error dialogs, and the test reads the page address from the
  WebView itself. With that, the website tab test passed 5 times in one
  run, and all 8 tests pass.
- The tests found no app bugs. `AppViewModel.signIn` resets the sign-in
  state after `openAccount()`, which would hide its "Sign in with an
  applicant account." message. Only a non-applicant account would reach it,
  and the API can't make a company account yet, so it was left as is.
