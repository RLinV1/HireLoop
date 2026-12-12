# Tasks

## 1. Fix

- [x] 1.1 Add a merge revision for `a7c3e9f1b250` and `b8d2f6a4c913`; `uv run alembic heads` prints one head; `upgrade --sql` from `a7c3e9f1b250` runs through it
- [x] 1.2 Add a test that fails on more than one head (checked: it fails without the merge revision)
- [x] 1.3 Note the test in `backend/alembic/CLAUDE.md`
