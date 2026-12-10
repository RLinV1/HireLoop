# 2026-12-10: Chrome Web Store release prep

## What changed

- `extension/manifest.json`: name "HireLoop: Job Application Autofill",
  short name "HireLoop", toolbar title and popup heading "HireLoop".
  Permissions unchanged (`activeTab`, `scripting`, `storage`, optional host
  permissions asked per server address).
- `extension/scripts/package.mjs` (`npm run package`): checks the manifest
  and remote code, writes `extension/dist/hireloop-extension-<version>.zip`.
  Tested by `extension/test/package.test.js`.
- `extension/PRIVACY.md`: the privacy policy the Store listing links to
  (GitHub URL, since there is no hosted HireLoop site).
- `extension/store/LISTING.md`: every dashboard field, the permission
  justifications, data-use answers and reviewer test steps.
- `extension/store/assets/`: four 1280x800 screenshots, small and marquee
  promo tiles, drawn by `extension/store/make-assets.mjs` from the real popup
  and panel code on a made-up "Northwind Robotics" form.
- `frontend/public/og-image.jpg`: the inherited WorkIt share card replaced
  with a HireLoop one (same 2400x1260 size).

## Decisions

- Privacy policy lives in the repo and is linked by its GitHub URL. A
  self-hoster's own `/privacy` page cannot be the Store's single URL.
- The fill panel's own heading still says "Application helper"
  (`src/content/panel.js`). Left alone because another session was editing
  fill code; rename it later and rerun `make-assets.mjs`.

## Still open

- Raymond must register the developer account ($5), upload the zip, paste
  `LISTING.md` and submit. Reviewers need a running server to test; the test
  steps are in `LISTING.md`. A screen recording helps if they push back.
- Figtree was not installed where the assets were drawn, so their text is in
  Inter. Rebuild on a machine with Figtree for an exact brand font.
