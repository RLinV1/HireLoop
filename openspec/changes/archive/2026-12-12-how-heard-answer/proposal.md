## Why

Almost every application asks "How did you hear about us?", and eBay's Workday form requires it. HireLoop had nowhere to save the answer, so the extension could never fill it. Raymond's answer is "LinkedIn".

## What Changes

- Auto Apply > Application Info gets a "How You Heard About Jobs" text box, saved as `how_heard` in the applicant's answer bank (JSONB, no migration).
- The extension's facts carry `how_heard`, so it fills "How did you hear about us?" text boxes, dropdowns and Workday listboxes from it.
- The fill engine's `how_heard` policy puts the saved answer first, ahead of the default "HireLoop" / "LinkedIn".

## Impact

- Backend: `schemas/autofill_answers.py`, `services/engine_profile.py`, `models/CLAUDE.md`, tests.
- Frontend: `lib/autofill-answers.ts`, `auto-apply/info/application-answers.tsx`.
- Extension: `content/profile.js`, `test/fill.test.js`.
