## Why

The limits on wrong passwords, password reveals and Gmail code checks lived in each API process's memory: a deploy reset them and two processes counted apart (issue 587).

## What Changes

- The limits are kept in a small Postgres table with a sliding window
- Tries sent at once take turns, across processes too
- A timer clears expired rows every 10 minutes
- The Gmail app password limit moved too, since it is also a password check

## Impact

A table `limited_tries` with row level security on (migration `f96c2b4d7e03`), a new service, three routers. The limits and their numbers are the same. No app change.
