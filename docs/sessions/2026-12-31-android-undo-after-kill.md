# 2026-12-31: Android, a job undone after a restart is dealt once

`SwipeDeck.resume()` now adds the saved Undo's job to `seen`, as `SwipeDeck.swift`'s init does. Without it, a refill that ran while that Undo was landing (`aJobUndoneAfterAKillIsNotDealtTwice`, with a slow dequeue) dealt the job beside itself. `FakeSource` in `SwipeDeckTest.kt` gained `dequeueHold`.

Not run locally (no Gradle in this session); the Android workflow runs the core tests.
