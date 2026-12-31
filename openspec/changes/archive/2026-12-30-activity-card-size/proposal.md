## Why

Home's Activity card squeezed 53 weeks into about 290 pixels, so a day was about 5 pixels wide, and its four numbers floated apart in the empty room under the grid. Raymond said it was too small and felt oddly spaced.

## What Changes

- The grid shows as many recent weeks as fit at about 14 pixels each: about 21 in Home's side column, the whole year on a wide card.
- The four numbers sit in tiles that fill the rest of the card. They still cover the whole year.

## Impact

- Frontend only: `streak.tsx`, `streak-model.ts`.
- On a narrow card, days older than the weeks shown can't be opened from the grid. The Applications page still lists them.
