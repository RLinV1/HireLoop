# Make the Workday search tests ignore machine speed

## Why

Two tests check that a Workday search with no results ends early. They measured real time, so a slow CI runner failed pull request 561, which only changed documentation.

## What Changes

- The tests count the time the extension asked to wait, not the time that passed.

## Impact

- `extension/test/` and `docs/ci.md` only. The extension does not change.
