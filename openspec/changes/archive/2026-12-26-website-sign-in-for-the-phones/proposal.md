## Why

The Android and iPhone apps take only an email and password, so someone who
signed up with Google, LinkedIn or GitHub had to set a password first. Raymond
asked for these ways to sign in to work in the apps themselves (2026-12-26).

## What Changes

- Both apps get **Sign In on the Website**: the phone's browser opens the
  website's Connect page and comes back to the app, signed in.
- The apps' website tabs are signed in by the app after such a sign-in.
- The password form stays.

## Capabilities

### Modified Capabilities

- `account-sign-in`: the phone apps can sign in through the website.

## Impact

`android/`, `ios/` and their docs. No API, website or database change.
