## Why

The Jobs page filters by Workplace, Job Type, Experience and Visa, but the
Android app's swipe deck had Date Posted only, so someone looking only for
remote internships swiped through every on-site full-time match.

## What Changes

- A Filters chip over the deck opens the Jobs page's Workplace, Job Type,
  Experience and Sponsors Visas choices; the deck is dealt again with them.
- The choices are kept on the phone across launches.
- An empty deck with filters on says so ("No more matches with these
  filters.").

## Capabilities

### Modified Capabilities

- `android-app`: the swipe deck takes the Jobs page's filters.

## Impact

- `android/` only (`core/DeckFilters.kt`, the API client, the deck, the
  Swipe screen, settings, unit and emulator tests). The matches route
  already reads these query parameters; no API change.
