# 2026-12-13: Orbit app layout

Second PR of the Orbit revamp, on top of PR #119. Raymond asked for the Jobs mockup's layout after reviewing the brand PR.

## What changed

- The seeker rail is a 240px labelled sidebar from xl (icon beside name, logo and wordmark on top) and the 88px rail of tiles below xl. `--rail-w` on the shell frame sets `--sidebar-width`, since shadcn's provider sets that inline.
- The compact job card shows its score as the 48px ring; `MatchScoreTile` is gone.
- The open job's match panel takes a "Why it fits" heading (`MatchRail`'s `heading`).

## Decisions

- The mockup's score breakdown bars are not built: the API returns one score and its reasons, so bars would show numbers nobody computed.
- The mockup's page heading ("Jobs picked for you" with a count) and its "Apply to 3 queued" button are not built: the top bar keeps the page title (KAN-944), and a queue count button reads as volume.
- The default Jobs view stays Card View; the split view is the mockup's layout and one switch away.

## Checked

- Screenshots at 1440px (sidebar) and 1200px (rail) with a demo user given six skills, so the rings and the panel draw real scores.
