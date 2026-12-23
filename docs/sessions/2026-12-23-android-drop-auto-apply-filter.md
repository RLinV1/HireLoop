# 2026-12-23: Android, drop the deck's Auto Apply Supported filter

Branch `fix/android-drop-auto-apply-filter`, stacked on `feat/android-dark-mode`. Round 9 fix.

## Found

Round 7 (#237) added the Jobs page's Auto Apply Supported to the deck's Filters. The matches route already deals only postings auto apply can fill (`backend/app/auto_apply/pipeline.py`, `auto_apply_only=True`), so the chip counted as a filter on the Filters chip but never changed the deck.

## What changed

- `DeckFilters.autoApply`, `AUTO_APPLY` and the dialog's chip are gone; a saved `auto_apply=true` is dropped on read (`DeckFiltersTest`).
- `SwipeTest.autoApplySupportedDealsWhatTheServerSays` is gone with it.
- `android/CLAUDE.md` says why the filter isn't offered.

## Security pass

Removal only. Nothing found.
