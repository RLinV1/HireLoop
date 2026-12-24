# 2026-12-24: iOS Auto Apply switches save one at a time (#289)

Raymond's round 2 ("keep working on iterating and fixing stuff"): issue #289, matching the Android app's `AutoApplyPanel` from #280.

## What changed

- `HireLoopCore/AutoApplyPanel.swift`: the Auto Apply tab's switches. A switch flips at once and goes back with the reason if its save fails. A save reads the server's settings first and changes one field, so a website change made since the tab opened is kept. One save at a time: a tap while one is on its way sends nothing, also when two taps land before the switches redraw as disabled (before, the second tap started its own save, and the first save's end turned the disabled state off under it). A read that started before or during a save is dropped, and so is a read that a newer read overtook. `clear()` at sign-out drops what is still on its way. The older-server sentence lives here now.
- `AppModel` keeps the panel's state (`autoApplyState`) and calls the panel; its own read numbering for the switches is gone.
- Stand-in server: `GET /__state` has `auto_apply_saves` (PUTs taken). The switch UI test checks one tap sends one save.

## Checked

HireLoopCore's 82 tests in `swift:6.0-noble` (14 new). A mutation check (drop the saving guard and the overlap check) fails four of the new tests. The app target and the UI test run on CI only.

## Open

- A real double tap on a phone is not checked; the core tests cover it with two taps in the same main-actor turn.
