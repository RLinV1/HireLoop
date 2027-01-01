# Undo after Not Interested keeps a saved job's notes (2027-01-01)

Issue #699, from the 2026-12-31 audit.

- **Cause:** Not Interested on a saved job moves its `job_applications` row to skipped (`pass_application`), and the row keeps its notes, Apply By and offer. Undo (`DELETE /applicants/{id}/applications/{job}/pass`, `remove_skipped`) deleted any skipped row. #690 made the website save the job again after Undo, but that made a new, empty row.
- **Fix:** `remove_skipped` now runs two statements. The first deletes the row only while it is skipped and holds nothing of the user's (`_holds_own`: notes, Apply By, offer, interview prep, an added job's typed company, title and description, a sent resume, an answer review, ticked consent boxes, or an event, sent application or written answer hanging on it). When nothing was deleted, the second puts a still-skipped row back to saved with `applied_at` null. Each statement checks the stage itself, so a change in between is never undone.
- **Decision:** such a row goes back to saved, not to the stage it had before the skip. Saved is the only stage a Not Interested press moves from. A row skipped from the queue (Skip, a closed job) that holds sent or written answers also goes to saved rather than losing them.
- **Not changed:** the route still answers 204, so the phones and the website need no change. The website's Undo still calls Save after it; saving a saved job is a no-op.

## Left

- The website's Show Again on a skipped job remembers the job as having no application until the page reloads, even when the server put it back to saved. The button looks the same either way.
- Postgres tests run only in CI here (no local test database in this workspace).
