# 2026-12-31: an upload says what it changed

## What changed

- `import_upload` compares the experiences before and after (`backend/app/services/experience_changes.py`) and answers `changes` on every upload, replace and Import Again.
- The website lists them (`frontend/src/components/experience-changes.tsx`): a dialog after an upload on Documents, in a job's resume picker and in onboarding, and inside the import card on Experiences.

## What an upload does today

- An upload writes straight into Experiences as its own entries. It never merges into another resume's (ADR 0004). Only onboarding shows a preview first.
- So a second resume never removes the first one's entries. Only a replace, Import Again and onboarding's confirmed save take rows away.

## Decisions

- A plain upload is compared with all the user's entries, the primary resume's copy first, then the newest. A replace is compared with what that upload held.
- An updated entry says the earlier version stays with its own resume, when it does.
- A changed title counts as an update when the company, the section and the start month are the same.
- Bullets pair when at least half their words match. Bullets in another order are no change.
- Skills are listed too, because the same comparison gives them. Personal info keeps its own review.

## Left

- **Import Again** from the Jobs page and from an upload with no entries opens Experiences on that resume and shows no list.

## Pick up

`backend/tests/test_experience_changes.py` holds the cases.
