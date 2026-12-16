# 2026-12-15: Ashby and Lever forms match their job

## What changed

- `_bare_link` and `bare_link` (`backend/app/queries/applications.py`) drop
  Ashby's `/application` and Lever's `/apply`. Filling one of those forms now
  moves the saved or queued job to In Progress instead of adding a copy.

## How it was found

- Test fills on three real Ashby postings each left a second job with the same
  title and no description.

## Left

- Copies added before this fix stay in the database. The user can remove them
  from the Tracker.
