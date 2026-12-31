## Why

The Android app's Documents and Profile tabs could not be reloaded short of an error, and a page that did not open had no Change address, as the iPhone app has (issue 596).

## What Changes

- A pull down from the top of a page reloads it, with a hint that says when to let go
- Scrolling back up, a dialog, a field or something being dragged never reloads
- A page that did not open offers Try again and Change address

## Impact

The Android app only: `core/PullToReload.kt` and `WebScreen.kt`. No new library.
