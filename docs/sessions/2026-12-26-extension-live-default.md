# 2026-12-26: Extension defaults to the live site

## What changed

- A new extension install connects to gethireloop.me with one press. A
  self-hosted address is under Settings in the panel. Saved servers stay.
- The manifest description, store listing and privacy policy no longer say the
  extension is for self-hosted servers only or never presses Submit.

## Decisions

- Connect asks for the website as well as the API. Without the website, the page
  cannot see that the extension is installed.
- The live addresses are constants in `extension/src/shared/server.js`.

## Still open

- After the store approves the listing, set `NEXT_PUBLIC_EXTENSION_INSTALL_URL`
  in the deploy workflow so the website links to it.
- Rebuild the store screenshots (`node extension/store/make-assets.mjs`): the
  connect one still shows an API address.
- The live site takes sign-ups by invite only, so the store's reviewer needs a
  test account.
