## Why

On Android, Back on Swipe closes the app and cancelled the swipes still being sent. They waited for the next launch, so the website did not show those jobs as queued. On both phones each right swipe and each Undo also read every application again, for numbers shown on another tab.

## What Changes

- Android sends swipes and Undo from the app's own scope, so Back no longer cancels them. Their order and the saved copy stay as they were.
- The next open waits up to 5 seconds for swipes still on their way, then gives up on them; they are still saved and sent again.
- Both phones read the statistics after a swipe only while the Auto Apply tab shows.

## Impact

Android and iPhone only.
