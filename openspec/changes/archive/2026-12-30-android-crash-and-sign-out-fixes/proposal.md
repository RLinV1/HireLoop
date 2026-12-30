## Why

Five small faults in the Android app: a crashed or reclaimed web page renderer closed the whole app, a 401 from `/auth/me` after a working refresh left the saved tokens for the next launch, late answers after sign-out could bring back the old server's filter lists or website address, Undo of a swipe kept from before a kill counted the queue below zero, and saving a very large file from the website could run out of memory on a plain thread and close the app.

## What Changes

- The Documents and Profile tabs handle a gone renderer: the dead view is dropped and a new one opens the tab's page, as iOS reloads in the same case.
- Being sent to sign-in (Sign out, a 401 from `/auth/me`, a non-applicant account) clears the saved encrypted session, as iOS's `leave()` does.
- The filter lists and the website address found from `/autofill/config` are dropped when the client changed while they were on their way.
- Undo never takes the queued count below zero.
- Saving a website file catches any error (an out-of-memory one says the file is too big), and the in-memory cap drops from 25 MB to 10 MB.

## Capabilities

### Modified Capabilities

- `android-app`: the website tabs survive a gone renderer; leaving the signed-in screen clears the saved session.

## Impact

`android/app` (`AppViewModel.kt`, `ui/WebScreen.kt`) and `android/core` (`SwipeDeck.kt`, with a test). No API change.
