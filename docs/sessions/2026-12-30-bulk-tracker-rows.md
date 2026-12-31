# 2026-12-30: Bulk Tracker rows

Issue 579. `PUT /tracker/stages` and `POST /tracker/delete` run the one-row code for each row, so the rules stay in one place; each row commits by itself, so one missing row never undoes the others.

Left: nothing.
