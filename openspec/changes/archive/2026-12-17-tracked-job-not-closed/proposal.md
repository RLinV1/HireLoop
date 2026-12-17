## Why

An application the extension tracked has no description, because the job is added from its page URL, company and title only. Its Overview tab said "This posting has closed", though HireLoop never knew the posting closed.

## What Changes

- The application page's Overview tab says the posting closed only when the tracker knows it (`open` is false).
- A job with no description that was never known closed says HireLoop has no description and links to the posting.
- The header status of such a job is Open, not Closed.

## Impact

Frontend only, `applications/[jobId]`. No schema or API change.
