# Show which resume gets replies

## Why

HireLoop stores which resume each application sent and the stage it reached,
but never shows them together, so a user cannot see which resume gets replies.

## What Changes

- The Resumes page shows a table: each resume sent, its applications, replies
  and interviews.
- New read `GET /applicants/{id}/resume-replies`. No migration.

## Capabilities

### New Capabilities

- `resume-replies`: replies and interviews counted for each resume sent.

### Modified Capabilities

None.

## Impact

`backend/app/{queries,routers,schemas}/tracker.py` and the Resumes page.
