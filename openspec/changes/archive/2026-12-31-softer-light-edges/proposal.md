## Why

Raymond saw the darker light mode edges live and found them far too strong. The empty days of Home's activity chart shared the line color, so they had turned a heavy grey too. Top Matches and the profile card also read as too short.

## What Changes

- Light mode card edges and lines are softer, between the first try and the last one.
- An empty day in the activity chart has a color of its own and is pale again.
- A Top Matches row is at least 96px tall beside the profile, so both cards are longer.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `website-theme`: a lower and an upper limit for light edges.
- `website-navigation`: the height of Home's two cards.

## Impact

`tokens.css`, `theme-dark.css`, Home's row frame and activity chart, and the copy of the edge color in the Android, iPhone and desktop apps. No API change and no migration.
