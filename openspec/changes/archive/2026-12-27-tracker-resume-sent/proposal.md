# Select the resume sent, from the Tracker

## Why

A person could name the resume they sent only while marking a job applied. An application marked another way stayed at "No resume recorded" for good, and the Tracker had no link back to the application.

## What Changes

- The Tracker lets the person select the resume they sent with an application, and change it later.
- Each application links back to the job's application site, in a new tab.
- "No resume recorded" in Replies by Resume opens those applications.

Out of scope: selecting one resume for many applications at once, and changing the resume from the board.

Pull request: `feat(web)`.

## Impact

- `frontend/src/app/(seeker)/applications/`, `jobs/apply-button.tsx`, `jobs/resume-picker.tsx`, `resumes/reply-table.tsx`. No API change and no migration.
