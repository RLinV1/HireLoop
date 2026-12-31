## Why

Uploading a resume writes its reading into the user's Experiences, and nothing said what that changed. A user who uploads a newer resume could not tell which entries were new, which had different words and which were gone.

## What Changes

- The API compares the user's Experiences before and after each upload, replace and Import Again, and answers `changes`: entries added, updated (each field and bullet, before and after) and removed, and skills added and removed.
- The website shows them in a **What Changed in Your Experiences** dialog after an upload on Documents, in a job's resume picker and in onboarding, and in the import card on Experiences.
- An upload that changed nothing says so, or opens nothing. It no longer says that it added entries the user already had.
- Onboarding opens the dialog only when the upload changed something the user already had, because the user has just checked the whole reading there.

## Impact

- `backend/app/services/experience_changes.py`, `bank.import_upload`, `ImportResult`.
- `frontend/src/components/experience-changes.tsx` and the four upload screens.
- No migration. The answer gains a key that older clients ignore.
