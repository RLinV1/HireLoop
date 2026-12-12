## Why

The user edits the standard application answers (work authorization, sponsorship, address, how they heard, links, EEO self-identification) as facts about themselves, and looks for them on My Profile. They sat under Auto Apply's Application Info, which made them hard to find.

## What Changes

- My Profile shows three answer cards under Contact & Links, Job Preferences and Top Skills: Work Authorization, Application Answers and Voluntary Self-Identification (closed until Show). Each is an open form with Save, as before.
- Leaving My Profile with an unsaved answer edit asks "Discard Your Changes?" first.
- Application Info keeps only what auto apply alone uses: Answer Bank and Files. Its tab opens Answer Bank.
- The old addresses `/auto-apply/info/work-authorization`, `/self-identification` and `/application-answers` forward to the matching card on `/profile`.
- Onboarding's line says the answer can be changed later on the Profile.
- The data model and the API are unchanged, so the Chrome extension and the Claude connection read the same answers as before.

## Impact

- `frontend/src/app/(seeker)/profile/` (new `answer-cards.tsx`, `profile-answers.tsx`; the two card components moved here from `auto-apply/info/`).
- `frontend/src/app/(seeker)/auto-apply/info/` (layout, sections, parts, leave guard), the Auto Apply tabs and the desktop page's forward.
- `frontend/CLAUDE.md`, `frontend/docs/screens.md`.
