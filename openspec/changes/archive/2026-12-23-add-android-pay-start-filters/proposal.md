## Why

The swipe deck's Filters had the Jobs page's Location, Role, Workplace,
Job Type, Experience and Visa, but not its Salary, Start Date or Auto Apply
Supported. Auto Apply Supported matters most on the phone: a right swipe
queues the job for auto apply, and this keeps the deck to jobs it can fill.

## What Changes

- Salary in the Filters dialog: Hourly or Yearly (only the units the picked
  job types are paid in, as on the Jobs page), then the Jobs page's presets
  as a minimum, sent as `min_pay` and `pay_per`.
- Start Date: the seasons `GET /jobs/facets` lists in `start_term`, sent as
  `start_term`, at most 12.
- Auto Apply Supported, sent as `auto_apply=true`.
- All three are kept with the other filters and counted on the Filters chip.

## Capabilities

### Modified Capabilities

- `android-app`: the deck's filters include Salary, Start Date and Auto
  Apply Supported.

## Impact

- `android/` only (`DeckFilters`, the API client, the view model, the
  Swipe screen, unit and emulator tests). The routes already take these.
