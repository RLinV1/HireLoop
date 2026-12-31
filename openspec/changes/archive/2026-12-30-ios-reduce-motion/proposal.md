## Why

The website skips the card's fly-out when reduced motion is on, but the iPhone app always threw the card with a rotation.

## What Changes

- With Reduce Motion on, a swiped card is removed with no throw.
- Android already does this: Compose reads the phone's animation setting, so with animations removed the throw takes no time.

## Impact

iPhone only.
