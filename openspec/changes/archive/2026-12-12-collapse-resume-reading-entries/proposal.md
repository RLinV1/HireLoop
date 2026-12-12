## Why

After a resume upload, onboarding's "Check what HireLoop found" step showed
every work, school and project entry fully open, bullets and all. A resume
with several jobs became a long wall of text to scroll past. Raymond asked
for the entries to start collapsed, opened with a click to check or fix
them.

## What Changes

- Each entry in the reading starts closed, as on the Experiences page: title,
  dates, place, and any "No ..." warning badges stay in view.
- A click on the entry (or its chevron) opens its details and bullets. The
  pencil still opens the editor to fix it.

## Capabilities

### New Capabilities

- `onboarding`: the resume reading step in onboarding.

## Impact

`frontend/src/app/onboarding/applicant/resume-step.tsx` and a comment in
`entry-row.tsx`. No API, schema or extension change.
