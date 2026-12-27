# Desktop app page

## What changed

- `/desktop` (Desktop App) with installers for Mac, Windows and Linux, recommended by a card on Home. The Auto Apply tab, which showed WorkIt's Mac app, is gone.
- The Release workflow builds the installers on each system and attaches them under names with no version.

## Decisions

- Fixed file names, so `releases/latest/download/...` needs no change per release. `lib/desktop-app.test.ts` checks the page's names against the workflow.
- With Swipe off, Auto Apply has one page left, so it draws no tab row.

## Left

- The five links answer 404 until the first release after this merges.
- The new release job has not run yet; it can only run on a release.
- `/download`, on the marketing site, still describes the other app and says Coming Soon.
