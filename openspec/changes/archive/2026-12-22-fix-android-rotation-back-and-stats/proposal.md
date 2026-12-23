## Why

- Turning the phone reloaded the HireLoop tab's page from Home, losing a
  form half filled in it, because Android rebuilt the activity.
- Back on the Swipe or Statistics tab closed the app instead of going to
  the HireLoop tab.
- Statistics left out applications in progress (started at an employer's
  form, not yet submitted), which the web app shows as In Progress.
- A card's "Posted today" used the posting's UTC date, so an evening
  posting in the Americas read as a day later than it was.

## What Changes

- The activity handles rotation and other size changes itself, so the
  page and the in-app view stay.
- Back on Swipe or Statistics goes to the HireLoop tab.
- An In progress row on Statistics.
- Posting times count on the phone's own calendar.

## Capabilities

### Modified Capabilities

- `android-app`: statistics list in-progress applications; rotation and
  Back keep the user in place.

## Impact

- `android/` only (manifest, tabs, statistics, card wording, unit and
  emulator tests). No API, migration or website change.
