## Why

The only Android build was a debug one (issue 594). A debug app lets anyone with the unlocked phone and a cable read its files, the website's sign-in included.

## What Changes

- Each release attaches a signed, shrunk `HireLoop-android.apk` once the signing key is in the repository's secrets
- CI builds the release version on every Android change
- The app's version is HireLoop's own

## Impact

`android/app`, the Android and Release workflows, and docs. The app's features do not change.
