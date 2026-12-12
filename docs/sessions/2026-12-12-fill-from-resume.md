# 2026-12-12: fill from the starred or chosen resume

## What changed

- Raymond: the fill should use the resume he starred, not what he typed in
  HireLoop. `GET /autofill/me` now takes the page and the resume and answers
  an upload's header details (name, email, phone, place, links) over the
  profile's, and only that resume's entries and skills.
- New `backend/app/services/resume_contact.py` (rules only).
- Extension: the bundle is asked per tab resume + page; a panel switch blanks
  what the old resume filled and fills again; the panel names the resume.
- Design: `docs/extension-resume.md`, "Filling from the resume".

## Decisions

- Application answers (work auth, EEO, address) stay the profile's: no resume
  holds them.
- A built resume keeps the profile's contact: its header prints the profile.
- A resume with no entries falls back to the whole bank rather than empty.
- Only fields the old resume filled and the user didn't change are cleared on
  a switch; selects and Workday panels are left.

## Left

- Header reading is rules only; two-column or image headers give no name.
- Not tried on the live eBay Workday page yet.

## Pick up

`cd backend && uv run pytest tests/test_autofill_resumes.py tests/test_autofill_helper_unit.py`;
`cd extension && npm test && CHROME_PATH=... npm run test:browser`.
