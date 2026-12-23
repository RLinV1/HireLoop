## Why

CVE-2026-137940 was published against Pillow 13.0.0 on 2026-12-22. 13.0.0 is
the newest Pillow and has no fixed release, and the Python audit is a
required check on `main`, so every pull request was blocked, including ones
that never touch the backend. Raymond chose to skip this advisory for now.

## What Changes

- The pip-audit step skips CVE-2026-137940 through 2027-01-22. After that day
  the skip ends by itself and the audit fails on it again.
- `docs/ci.md` says how to add, and remove, such a skip.

## Capabilities

None: CI only.

## Impact

- `.github/workflows/ci.yml`, `docs/ci.md`. No app change.
