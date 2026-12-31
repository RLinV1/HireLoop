# 2026-12-30: A light read of the applications' stages

What changed (issue 584): `GET /applicants/{id}/applications/stages`, used by the website's job buttons and both phones' statistics.

Decisions: the issue asked for job id and stage only. The read also has `applied_at`, because the phones count applications per week from it; without it they would still need the full list. An older server answers 422 (it reads "stages" as a job id), so the phones then read the full list.

Left: the speed gain was not measured. Issue 585 (pages for the Inbox and tracker events) stays open: the Inbox is switched off (`INBOX_LIVE`), and the Calendar needs every event, so a limit of 50 would hide some.
