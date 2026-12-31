# Softer light edges and taller Home cards

Raymond saw #702 live: the borders were way too defined, and Top Matches and the profile card needed to be longer.

## What changed

- `tokens.css`, light only: a card's edge is #bdbdbd (1.9:1; was #a3a3a3) and a rule #d2d2d2 (1.5:1; was #c8c8c8). `theme-contrast.test.ts` now holds an upper limit as well, so the next change cannot swing too far either way.
- Empty days in the activity chart drew in the rule's color, so #702 turned them heavy grey. They have `--color-streak-0` now: #e8e8e8 in light, as before, and unchanged in dark.
- A Top Matches row beside the profile is 96 to 112px tall (it was 64 to 96). The profile card stretches to match. The window heights that show a sixth to eighth row moved up to fit.
- Android, iPhone and the desktop app's own pages use the new edge.

## Not checked

The signed-in page on a running stack, the website tour, and builds of the phone apps (CI does those).
