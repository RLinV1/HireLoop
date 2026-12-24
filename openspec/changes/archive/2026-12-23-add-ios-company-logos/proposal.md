## Why

The Android app (and, with this round, the desktop app) draws each
company's logo on the deck's cards from the user's own server. The iOS app
showed only a letter; `ios/CLAUDE.md` listed logos as open.

## What Changes

- `HireLoopCore`: `JobCard.companyDomain`, `HireLoopAPI.logo(domain:)` (no
  token, domain checked by `Logo.isDomain`, a bitmap by its first bytes
  `Logo.isRaster`, up to 512 KB), and `LogoCache` (an actor: once per
  domain, a miss kept, requests in flight shared, 200 at most).
- The app: `CompanyTile` (letter, then the logo decoded with ImageIO at
  most 144 px a side, refusing more than 4096 x 4096 pixels), a cache per
  client in `AppModel`, dropped at sign-out.
- Tests: 6 core tests; a UI test against the stand-in (logo drawn and
  named, Northwind once, Contoso's miss once, no token), the stand-in gains
  one logo.

## Impact

- `ios/HireLoopCore/Sources/HireLoopCore/{HireLoopAPI,Models,Logo}.swift`,
  `ios/HireLoop/{AppModel,SwipeView,CompanyTile}.swift`,
  `ios/e2e/fake_server.py`, tests, `ios/CLAUDE.md`.
