# 2026-12-31: I didn't submit this keeps the answers as a draft

## What changed

- `finish` with outcome `unsubmitted` now calls `reopen_sent` (`app/auto_apply/queries.py`), which turns the final `sent_applications` row back into a draft and drops its frozen cover letter. Before, the final row stayed and every later PUT answered 409 `KEPT`, which the extension reads as success, so What You Sent kept the false submit's answers for good.

## Decisions

- The Tracker's move back to In Progress keeps the sent copy, on purpose: there only the stage changes (`queries/tracker.py`, `set_stage`).

## Left

- The application's `sent_resume_id`, set by the false submit's final PUT, stays until the real submit replaces it.

## Pick up

`tests/test_applied_at.py`, `test_unsubmitted_turns_what_it_sent_back_into_a_draft`.
