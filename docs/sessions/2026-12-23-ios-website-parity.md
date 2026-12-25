# 2026-12-23: iOS, caught up with the website

Branch `feat/ios-website-parity`, stacked on `feat/ios-more-filters`.
Same two changes as the desktop app's #250 (see
`2026-12-23-desktop-website-parity.md` for what was looked through).

- `Stats.inProgress` = in_progress + saved, no Saved row (StatsView).
- `JobFormat.site`: "Posted today · Greenhouse" on the card.
- Core tests 58 pass locally (Docker Swift); the Statistics UI test checks
  In progress is 2 with the stand-in's new saved and started jobs.
