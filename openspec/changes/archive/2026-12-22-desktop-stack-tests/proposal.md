## Why

The desktop app's end-to-end tests run against a stand-in for the API. A change to the real routes, or a difference the stand-in doesn't copy, would pass them. The Android app has tests against the real stack; the desktop app should too.

## What Changes

- `desktop/e2e/stack.spec.ts`: the built app against a running HireLoop stack, checked against what the API answers for the same account: the deck, swipes right and left with Undo, Past 3 Days, Statistics, the HireLoop tab's website. It skips without `HIRELOOP_E2E_API`.
- `.github/workflows/desktop-stack.yml`: starts the Compose stack as the Android emulator workflow does, seeds it with `android/e2e/seed.py`, and runs those tests.

Tests and CI only: no behavior changes (`skip_specs`).

Pull request: `test(desktop): end-to-end tests against the Compose stack`.

## Impact

- `desktop/e2e/stack.spec.ts`, `desktop/playwright.config.ts`, `.github/workflows/desktop-stack.yml`, `desktop/CLAUDE.md`, `docs/ci.md`, the session note.
