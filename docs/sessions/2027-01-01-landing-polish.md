# Landing page polish (2027-01-01)

## What changed

- Hero: the card moved away from the ring (`.loop-core`), and the grey ground fades into the page.
- The four feature panels play their step once as they open (`.step` in `landing.css`, `data-play` in `feature-panels.tsx`).
- Extension page: more space above the captions, less below. The "Filled" count moves by the row's real height (1.15em).

## Decisions

- One-shot CSS animations on transform, opacity and clip-path, not loops: a panel opens again every few seconds.
- `.step` does nothing outside `.panel-visual[data-play]`, so the same pictures on the feature pages stay still.

## Checked

Tried on the live page with the new styles put in by hand, in Chrome: steps end about 1.5 seconds after a press, typical frame 6 to 12 ms at desktop, phone and 4x slowed CPU. Nothing plays with reduced motion. Type-check left to CI.

## Left

Not seen in Safari or Firefox.
