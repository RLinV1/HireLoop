# 2026-12-23: Android, caught up with the website

Branch `feat/android-website-parity`. The same two changes as the desktop
app's #250 and the iOS app's #251 (`2026-12-23-desktop-website-parity.md`
says what was looked through).

- `Stats.inProgress` = in_progress + saved, no Saved row (StatsScreen).
  Closes the open item in `2026-12-15-tracker-no-saved.md`.
- `JobFormat.site`: "Posted 3 days ago · Greenhouse" on the card.
- Core tests updated and added. Gradle couldn't fetch its plugins in this
  cloud container (dl.google.com refused), so core and emulator tests ran
  in CI only.
