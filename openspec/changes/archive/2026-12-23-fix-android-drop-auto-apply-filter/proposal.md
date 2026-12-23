## Why

The Filters dialog's Auto Apply Supported (from #237) changes nothing: the
matches route only deals postings auto apply can fill
(`auto_apply/pipeline.py`, `auto_apply_only=True`). A chip that counts on
the Filters chip but never narrows the deck is misleading.

## What Changes

- Auto Apply Supported is removed from the deck's filters and the dialog.
- A saved `auto_apply=true` from the earlier version is dropped on read.

## Capabilities

### Modified Capabilities

- `android-app`: the deck's filters no longer list Auto Apply Supported.

## Impact

- `android/` only (`DeckFilters`, the Swipe screen, unit and emulator tests, docs).
