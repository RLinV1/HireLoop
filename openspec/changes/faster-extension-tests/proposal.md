## Why

The extension's unit tests took 11m 43s in CI on every pull request. Nearly all of it was `workday.test.js`, whose tests wait on real timers one after another.

## What Changes

- The Workday tests run eight at a time inside their file, and the slow shared-list tests in `form-safety.test.js` run together. No test, wait or limit is changed.

## Impact

`extension/test/` only. Nothing the extension does changes.
