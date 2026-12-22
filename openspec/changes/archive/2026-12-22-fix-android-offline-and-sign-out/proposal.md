## Why

Four ways the Android app treated an ordinary problem badly:

- Opened while the server was off or the phone offline, it dropped the
  user on the sign-in screen with the session still saved, so they typed
  their password again for nothing (and a second sign-in left the first
  session open at the server).
- When the server refused the refresh token mid-session (signed out
  elsewhere, or expired), the app stayed on its tabs and every screen said
  "Signed out" on its own, with no way back but Sign out.
- An answer that wasn't the JSON the app expects (a captive portal's page,
  a proxy error) threw an exception nothing caught, so the app crashed.
- Network errors showed OkHttp's own words ("Failed to connect to
  /192.168.1.20:8000"), and an Undo that couldn't reach the server was
  lost instead of staying to try again.

## What Changes

- A "Can't reach HireLoop" screen at launch: the session is kept, Try again
  opens it with no password, Sign out ends it.
- A refused refresh token sends the app back to sign-in once, with "Your
  session ended. Sign in again."
- Unreadable answers become an API error with a sentence, never a crash.
- One plain sentence for an unreachable server everywhere; an Undo that
  didn't reach the server stays.
- The sign-in password is no longer kept in the activity's saved state.

## Capabilities

### Modified Capabilities

- `android-app`: sign-in and Undo behaviour when the server can't be
  reached or ends the session.

## Impact

- `android/` only (core API client, swipe deck, view model, screens,
  emulator and unit tests). No API, migration or website change.
