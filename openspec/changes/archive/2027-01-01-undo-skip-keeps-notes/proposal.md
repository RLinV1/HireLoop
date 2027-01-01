## Why

Not Interested on the Jobs page turns a saved job's row into a skipped one, and the row keeps the job's notes, Apply By and offer. Undo (`DELETE /applicants/{id}/applications/{job}/pass`, `remove_skipped`) deleted that row. The website saves the job again after Undo (#690), but the notes, Apply By, offer, events and anything else on the row were gone for good (#699).

## What Changes

- Undo on a skipped job deletes its row only when the row holds nothing of the user's.
- A skipped row that holds notes, Apply By, an offer, interview prep, an added job's typed text, a sent resume, a review, ticked boxes, or has events, sent answers or written answers hanging on it goes back to saved instead, with all of it kept.
- The delete checks this in the same statement, so a note saved in between is never lost.

## Impact

API only (`app/auto_apply/queries.py`, `remove_skipped`). The route still answers 204. No migration. The website's Undo, which saves the job again, keeps working: saving a saved job changes nothing. A left swipe on the phones or the website's Swipe tab only skips a job with no application, so its Undo still deletes the row.
