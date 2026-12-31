# 2026-12-31: API caps under load, and NUL bytes

## What changed

- `queries/applicant_lock.py`: `lock_applicant`, one advisory lock per applicant (the key `claude_requests` used). Claude requests, cover-letter uploads, typed letters (new cap `MAX_OWN`, 200), the Claude request a letter leaves (`letter_writer._ask_claude`) and Make Default all take it before they count or clear.
- 422 for a NUL byte in an event's title, note and meeting link, a letter's name, text, company and title, and an added job's company and title.
- `queries/tracker.py`, `_proposed`: the event is read `FOR UPDATE`, so an accept and a dismiss sent at once decide it once.

## Decisions

- A cap of 200 typed letters: far past what anyone keeps, small enough that a loop can't fill the table.

## Left

- `GET .../letters` still returns every letter with no paging; with the cap that is at most 200 typed, 20 uploaded and the generated ones.

## Pick up

New tests in `tests/test_cover_letters.py`, `tests/test_tracker.py` and `tests/test_tracked_added_jobs.py`; each fails on `main`.
