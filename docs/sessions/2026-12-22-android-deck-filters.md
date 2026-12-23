# 2026-12-22: Android swipe deck filters

Branch `feat/android-deck-filters`, stacked on `fix/android-offline-and-sign-out`. Round 3 of the Android work.

## What changed

- `core/DeckFilters.kt`: the Jobs page's Workplace, Job Type, Experience and Visa options, the query pairs (GET /jobs' names) and saving to settings.
- Swipe screen: a Filters chip and dialog; a new choice deals a new deck. Kept in `Settings.deckFilters`.
- An empty deck with filters on says "No more matches with these filters."

## Decisions

- A dialog rather than a bottom sheet: stable Material 3 API, and simpler for the emulator tests.
- A saved value no longer offered is dropped on read, so it never reaches the server.

## Security pass

Values reach the URL only from the fixed option lists (also on read from settings), through OkHttp's encoding. Nothing found.

## Left

- Location, Role, Pay and Start Date need the Jobs page's pickers (`android/CLAUDE.md`, Open).
