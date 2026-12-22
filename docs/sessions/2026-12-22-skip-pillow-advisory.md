# 2026-12-22: skip the Pillow advisory in the Python audit, for now

Branch `ci/skip-pillow-advisory-for-now`.

## What changed

- CVE-2026-137940 (Pillow 13.0.0, published 2026-12-22) failed the required "Audit Python dependencies" check on every pull request. No fixed Pillow exists yet.
- Raymond chose "Skip it for now". The pip-audit step's `SKIP_UNTIL` skips it through 2027-01-22; after that the audit fails on it again by itself.

## Decisions

- A dated skip rather than an open-ended `--ignore-vuln`, so it can't be forgotten.
- Pillow is only used to resize profile pictures (`backend/app/services/avatar.py`).

## Left

- Upgrade Pillow once a fixed release is out, and remove the entry from `SKIP_UNTIL`.
