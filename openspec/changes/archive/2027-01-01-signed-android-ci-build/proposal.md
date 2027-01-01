## Why

CI kept only the debug APK (issue 594), and nothing checked that the release build can't be debugged. A debuggable app lets adb copy its files, the website's cookies included, and lets Chrome inspect its web views.

## What Changes

- CI checks every release build: Android can't debug it, it still holds the files the app reads, and a signed one is not signed with Android's debug key
- On `main`, once the signing key is in the repository's secrets, CI signs the release build and keeps it as the run's artifact; pull requests never get the key
- A key with another alias or its own password works through two optional secrets
- `docs/releases.md` gives the steps to make the key and add the secrets

## Impact

The Android and Release workflows, `android/app/build.gradle.kts`, `android/scripts/check-release-apk.sh` and docs. The app's features do not change. The emulator tests still run the debug build.
