# Job row borders and a shorter profile card

Raymond saw #677 live and said light mode was still hard to see, each job needed a more defined border, and the profile card had too many details.

## What changed

- `tokens.css`, light only: a card's edge is #a3a3a3 (was #c4c4c4), a rule #c8c8c8 (was #d6d6d6). `theme-contrast.test.ts` holds 2.3:1 and 1.6:1. These replace the values in `2026-12-31-light-mode-edges.md`.
- Each Top Matches row, and its skeleton, has the card's edge around its grey fill.
- The profile card shows the six facts Raymond named: email, phone, location, education, LinkedIn, experience. GitHub, portfolio, skills, starred resume and work authorization are gone from it.
- "N things to add" on the card is a link, because work authorization no longer has a line with an Add link.
- Android, iPhone and the desktop app's own pages use the new edge.

## Checked

The Home tests, contrast tests, lint and type check pass. The rows and card were looked at as a still page drawn with the real styles and made-up data.

## Not checked

The signed-in page on a running stack, the website tour, and builds of the phone apps (CI does those).
