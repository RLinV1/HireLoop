## Why

A form the applicant starts and never submits leaves no trace in HireLoop, and
what they typed is lost. An applied job does not show what was sent either.

## What Changes

- Pressing Fill on an application form puts the job on the Tracker as
  **In Progress**, a new stage between Saved and Applied.
- The form's answers are saved to the applicant's own server as they type, and
  come back into empty boxes on the next Fill.
- Once the site confirms the applicant's own submit, the final answers replace
  the draft, with the resume and cover letter the form took.
- The application's page shows Key Information, Files and Answers, and an In
  Progress one has Continue Application.
- One switch, **Track my applications and save my answers**, turns it all off.

## Capabilities

### Modified Capabilities

- `extension-autofill`: In Progress tracking, saved answers, what is never
  collected.

## Impact

- Two migrations: `c8e4a7d2f915` (the `in_progress` stage) and `e7b3c9a1d4f2`
  (draft flag and cover letter columns on `sent_applications`).
- `PUT .../applications/{job_id}/sent` takes drafts and file references;
  `POST /jobs/added-by-link` takes `started`.
- No new host is called.
