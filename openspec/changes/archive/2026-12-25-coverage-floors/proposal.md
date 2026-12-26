## Why

No part of HireLoop measured how much of its code the tests run, so nobody could tell a tested file from an untested one.

## What Changes

- Measure line coverage in the backend, Scout, scraper, extension, desktop, Android core and iOS core tests, untested files included.
- Fail those jobs under 80%.
- Run the extension's files through helpers that name them, so sandboxed files are measured.

## Impact

- `ci.yml`, `desktop.yml`, `android.yml`, `ios.yml`; developer dependencies `pytest-cov` and `c8`.
- No change to the running app.
