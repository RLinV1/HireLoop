## Why

The deck's cards showed a letter where the Jobs page shows the company's
logo. The open question was fetching images from other sites; the stack
already keeps each company website's icon (`GET /company-logos/{domain}`),
so the app can draw logos from the user's own server alone.

## What Changes

- `company_domain` is read from the matches, and the card draws the
  server's copy of the company's icon on a white tile, its letter until it
  loads or when there is none.
- The logo is asked for with no token, only as an image up to the server's
  512 KB cap, decoded small and kept in memory until sign-out.
- The emulator seed gives every seeded company a website and keeps a plain
  icon for it in the stack.

## Capabilities

### Modified Capabilities

- `android-app`: the deck's cards show the company's logo from the user's
  server.

## Impact

- `android/` (the API client, a logo cache, the Swipe screen, unit and
  emulator tests, docs) and `android/e2e/seed.py`.
