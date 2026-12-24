# 2026-12-23: removed jobs never closed

- After the first full round on the real stack, the log said "Surge guard: refusing to close 38 of 17613", though the limit is half.
- Cause: `closing <= :share * total` in `closures.py`. Postgres took `:share` as a bigint because `total` is one, so 0.5 became 0. Read-only check on the stack: `:share * total` gave `0`, and with the cast 38 is allowed.
- Fix: cast the share. New test: 3 of 30 close. `import_jobs.py` does its check in Python and was never affected.
