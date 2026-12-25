## Why

A swipe saved from before the app was killed was sent again exactly as made, so it could set back a job the applicant had changed on the website since, such as skipping one they had saved (#349).

## What Changes

- Before resending a saved swipe, both phone apps read the job's application. A job that has one is left as it is.

## Impact

- `android/` and `ios/`. It uses the API's existing `GET /applicants/{id}/applications/{job_id}`.
