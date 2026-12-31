# 2026-12-30: Notes on an application

Issue 577. One text column on the application, saved whole. One save runs at a time and the newest text always goes last, so a slow save never overwrites a newer one.

- The issue also names the Tracker's detail panel. That panel became the application's page (KAN-256), so the box is there.
- Migration `b52e8d0f3a69` must run before the API that reads the column. The stack's `migrate` service does that by itself.

Left: other open pull requests add migrations after the same one. After one merges, point the next one's `down_revision` at it (`tests/test_migration_heads.py` fails until then).
