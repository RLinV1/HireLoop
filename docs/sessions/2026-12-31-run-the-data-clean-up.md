# 2026-12-31: Old data is deleted on time

- `app/services/retention.py` sets a period for each kind of record, but nothing ran it: the workflow it named was never in this repository. The `jobs` service now runs it after each round, on the live site and on self-hosted stacks.
- It deletes only tables listed in `RETENTION`: logs, daily counts, read notifications, fill events and fill reports. Never applications, resumes, answers or accounts.
- `purge_old_data --dry-run` counts what would go first.

Left: nothing. The first round on the live site deletes everything already past its period; look at `old_rows_deleted` in the jobs service's log.
