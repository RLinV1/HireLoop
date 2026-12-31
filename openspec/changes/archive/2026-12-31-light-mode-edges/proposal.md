## Why

In light mode the edges of cards and the lines between sections are so faint that Raymond could not see where one section ended. The light and dark switch is two clicks deep in the account menu. Home's profile card shows four facts in tall boxes and looks empty.

## What Changes

- Lines and card edges are darker in light mode, and Home's tiles get an edge.
- The top bar has a light and dark button to the right of the notifications bell.
- Home's profile card lists every saved link, education, latest experience, skills, starred resume and work authorization, in compact rows.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `website-theme`: visible edges in light mode, and a switch in the signed-in top bar.
- `website-navigation`: what Home's profile card shows.

## Impact

Website only: `tokens.css`, the seeker layout and Home's profile card. Home makes one more read, the experience bank. No API change and no migration.
