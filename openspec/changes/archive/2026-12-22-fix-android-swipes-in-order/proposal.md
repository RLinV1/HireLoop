## Why

- Two fast swipes sent their two writes to the server at once. Whichever
  answered last set Undo, so Undo could take back the first swipe instead of
  the second, and an Undo pressed while a swipe was still on its way could
  act on the wrong job.
- Two statistics reads in flight (after a swipe, then a tab press) could
  finish in the wrong order, leaving older counts on screen.

## What Changes

- The deck sends one write at a time, in swipe order; Undo waits for the
  swipes before it and takes back the last one.
- A newer statistics read cancels the one in flight, and Sign out cancels
  any read.

## Capabilities

### Modified Capabilities

- `android-app`: Undo always takes back the last swipe, however fast the
  swipes.

## Impact

- `android/` only (`SwipeDeck`, the view model, unit and emulator tests).
