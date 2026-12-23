# 2026-12-22: Android, home address scheme and Sign out clearing the web cache

Branch `fix/android-home-address-and-sign-out-cache`, stacked on `feat/android-deck-filters`. Round 4.

## What changed

- `ServerAddress.parse`: no scheme typed means `http://` for a private address, `https://` elsewhere (as the extension's `normalizeServer`).
- Sign out: `AppViewModel.clearWebCache` empties the in-app view's disk cache; the signed-in screen destroys its WebView when it leaves.
- The deck's load failure says the one unreachable sentence instead of "Pull to try again".

## Security pass

The http default only applies where plain http was already accepted when typed out. Sign out now removes the cached website pages, which held the applicant's own data. Nothing else found.

## Tests

- `core`: `ServerAddressTest` (bare home addresses), `SwipeDeckTest` (load failure wording).
- Emulator: `WebTabTest.signOutSignsTheWebsiteOutToo`.
