## Why

After the app was closed and opened again, its saved Undo could take back the last swipe, but that job was not marked as shown. A refill while the Undo was landing (the user swiped the next card at once) dealt the same job a second time. The iPhone app already marks it as shown.

## What Changes

- On Android, the job behind a saved Undo counts as shown, as on the iPhone, so a refill never deals it again.

## Impact

`android/core` (`SwipeDeck.resume`). No API change.
