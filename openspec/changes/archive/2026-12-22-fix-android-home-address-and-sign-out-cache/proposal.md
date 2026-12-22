## Why

- Typing a home server's address without a scheme (`192.168.1.20:8000`)
  made it `https://`, which a home server rarely serves, so sign-in said
  the server couldn't be reached. The extension makes the same address
  `http://`.
- Sign out cleared the HireLoop tab's cookies and web storage, but left the
  in-app view's disk cache (the signed-in website's pages) and the view
  itself with its history.
- An empty deck that couldn't load said "Pull to try again", but the deck
  has no pull to refresh (its button is Check again).

## What Changes

- An address with no scheme gets `http://` on a private address and
  `https://` elsewhere.
- Sign out also clears the in-app view's cache and destroys the view.
- The deck's load failure uses the app's one unreachable sentence.

## Capabilities

### Modified Capabilities

- `android-app`: the address check fills in the scheme as the extension
  does; Sign out leaves nothing of the website behind.

## Impact

- `android/` only. No API, migration or website change.
