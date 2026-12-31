## Why

HireLoop sets how long it keeps each kind of record, but nothing ran the purge: the workflow its code named is not in this repository. Old rows stayed for good on the live site and on every self-hosted stack.

## What Changes

- The `jobs` service deletes rows past their period after each round
- The privacy page names the periods

## Impact

`job_refresh.py`, `retention.py`'s notes and the privacy page. No migration. The first round after an update deletes everything already past its period.
