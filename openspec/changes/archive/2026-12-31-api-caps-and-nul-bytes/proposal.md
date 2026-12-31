## Why

The 2026-12-31 audit found four small gaps in the API:

- Typed cover letters had no cap, and each holds up to 10,000 characters.
- The upload cap, and the cap on Claude requests a letter leaves, counted without a lock, so requests sent at once passed them.
- Two letters made default at once broke the one-default index and answered 500.
- A NUL byte in an event's title or note, a letter's name or text, or an added job's company or title answered 500, since Postgres text takes none.
- An accept and a dismiss of one Gmail update sent at once could both pass the "already decided" check.

## What Changes

- Typed letters stop at 200 (409). Every cap on one applicant's rows takes one advisory lock before it counts.
- Making a letter default takes the same lock, so two at once leave one default.
- Those text fields answer 422 on a NUL byte.
- Accepting or dismissing an update locks the event first.

## Impact

Cover-letter, tracker and added-job routes. No migration.
