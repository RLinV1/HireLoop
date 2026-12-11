# Proposal

## Why

Releases now have numbers (`docs/releases.md`), but nobody running HireLoop can
see which version they have, or learn that a newer one is out without watching
GitHub.

## What Changes

- The web app's account menu ends with "HireLoop vX.Y.Z", linked to the
  Releases page.
- When a newer GitHub Release exists, the menu adds "vX.Y.Z is out: see what's
  new", linked to that release's notes. The web server asks GitHub's public
  API at most every 12 hours. `UPDATE_CHECK=off` turns it off.
- The extension's popup shows its version beside its name.
- Docs: `docs/releases.md`, `selfhost/NO-PHONE-HOME.md`, `.env.example` files,
  `frontend/CLAUDE.md`.

Pull request: `feat(release): show the version and say when an update is out`.

Out of scope: updating HireLoop from the app; the extension checking for its
own updates.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `releases`: adds where the version is shown and the update notice.

## Impact

- `frontend/src/lib/update-check.ts`, `version-compare.ts` (+ test),
  `src/app/(seeker)/version-note.tsx`, `account-status.tsx`,
  `src/shared-ui/account-menu.tsx` (a `footer` prop).
- `extension/src/popup/` (version beside the name).
- New outbound call from the web server to `api.github.com`, with its off
  switch and a `NO-PHONE-HOME.md` line. `UPDATE_CHECK` in Compose.
