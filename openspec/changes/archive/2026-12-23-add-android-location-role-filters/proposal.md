## Why

The swipe deck's Filters had the Jobs page's Workplace, Job Type,
Experience and Visa, but not Location or Role, the two filters people use
most on the Jobs page.

## What Changes

- Location and Role groups in the Filters dialog, with the server's own
  choices (`GET /jobs/locations`, `GET /jobs/facets` `role`), the busiest
  first and Show all for the rest.
- Picked places and roles are kept with the other filters and sent to
  `matches` as `location` and `role`.

## Capabilities

### Modified Capabilities

- `android-app`: the deck's filters include Location and Role.

## Impact

- `android/` only (`DeckFilters`, the API client, the view model, the
  Swipe screen, unit and emulator tests). The routes already exist.
