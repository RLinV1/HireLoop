## Why

Filling Education on Workday stalled for many seconds. When a school or major search found nothing, Workday said "No Items" and the extension waited the full 4 seconds anyway, once for each name it tried.

## What Changes

- A Workday search that says "No Items" ends about half a second after it says so.
- A "No Items" that is replaced by results is still ignored.

## Capabilities

### Modified Capabilities

- `extension-autofill`: how long a Workday search waits.

## Impact

`extension/src/content/workday.js`. On the mock page, Education with a major whose first two names are not listed went from 13.4 to 6.1 seconds.
