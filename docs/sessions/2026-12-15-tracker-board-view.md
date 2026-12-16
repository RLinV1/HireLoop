# The Tracker's Board View

## What changed

The Tracker has a third view with one column per stage. A card can be dragged
between stages, or moved with the stage menu it carries.

## Decisions

- **It lives on the Tracker only.** Raymond decided against putting it on
  Home. List View stays the default.
- **Native drag and drop, no library.** Touch and keyboard use the stage menu.
- **Saved and In Progress take no drops**, the same rule as the stage menu.

## Found in the browser check

A move whose save never reached the server gave no message and left the card
in the new column. The board now puts it back and says so.

## What is left

Nothing open.

## How to pick up

`applications/board.tsx` draws the board, and `board-moves.ts` holds the rules
for what can be dropped where.
