## Why

The iOS Auto Apply tab disabled both switches while one saved, but a second tap that landed before the screen redrew could start a second save beside the first, and the first save's end turned the disabled state off while the second was still on its way. The Android app moved these rules into its core as `AutoApplyPanel` (#280); iOS had them spread through `AppModel`, untested (issue #289).

## What Changes

- New `HireLoopCore/AutoApplyPanel.swift`, the Android class's rules: one save at a time, a read that overlapped a save is dropped, a read that a newer read overtook is dropped, and sign-out (`clear()`) drops anything still on its way.
- `AppModel` keeps only the panel's state and calls it; the older-server sentence moves to the core.
- The stand-in server counts the settings saves, and the switch UI test checks one tap sends one save.

Pull request: `fix(ios): Auto Apply switches save one at a time`.

## Impact

- `ios/HireLoopCore` (new `AutoApplyPanel`, 14 tests), `ios/HireLoop/AppModel.swift`, `ios/e2e/fake_server.py`, the switch UI test, `ios/CLAUDE.md`.
