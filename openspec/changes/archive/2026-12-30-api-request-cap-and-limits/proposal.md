## Why

The 2026-12-30 audit found three small API gaps. Claude requests sent at once could all pass the cap of 20 waiting forms, because the count and the insert weren't serialized (a test showed 8 of 8 passing a cap of 3). The failed-attempt limiter kept a key tried once in memory until restart. `GET .../applications` took any number of `stage` values, against the routers' rule for repeated query fields.

## What Changes

- `create_request` takes a per-applicant advisory lock before counting waiting requests.
- `FailedAttempts` drops expired keys every 256 tries.
- `stage` on the applications list takes at most 20 values.

## Impact

`backend/app/routers/claude_requests.py`, `backend/app/services/rate_limit.py`, `backend/app/routers/auto_apply.py`. No schema or API shape change.
