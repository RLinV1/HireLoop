## Why

The Tracker shows applications as a table or cards only. Users want to see
where each one stands and move it along, as on a kanban board.

## What Changes

- The Tracker gets a third view, **Board View** (`?view=board`), with one
  column per stage.
- A mouse can drag a card to Applied, Interviewing, Offer or Rejected. Touch
  and keyboard use the stage menu on the card.
- List View stays the default, and Home does not change.

## Capabilities

### New Capabilities

- `tracker-board`: the Tracker's Board View and how cards move on it.

## Impact

- `frontend/` only. It uses the stage menu's existing API call: no new
  endpoint, migration or dependency.
