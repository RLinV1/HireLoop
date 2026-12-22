## Why

The Android app's deck filters by Workplace, Job Type, Experience and Visa
(#215); the iOS deck had Date Posted only.

## What Changes

- A **Filters** chip on the Swipe tab opens a sheet with the Jobs page's
  Workplace, Job Type, Experience and Sponsors Visas choices. Show matches
  deals a new deck; the choices are kept between launches.
- `HireLoopCore.DeckFilters`, sent as the Jobs page's query names, which the
  matches route already reads. No backend change.

Type and scope: `feat(ios)`.
