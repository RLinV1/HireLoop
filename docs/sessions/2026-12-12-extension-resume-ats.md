# 2026-12-12: resume and ATS score in the extension panel

## What changed

- Raymond asked for the extension to show his resume and its ATS score on
  the job page (eBay Workday posting). New box at the top of the review
  panel: resume name, Starred / Tailored tag, View link, switcher, score,
  missing keywords, tips, Get AI suggestions.
- New routes in `backend/app/routers/autofill_resumes.py`: resume list,
  resume file (built resumes rendered as PDF), page ATS score. Design:
  `docs/extension-resume.md`.
- The form's resume is now tailored-for-this-posting, else starred (built
  or uploaded), else newest upload. Before, a starred built resume was
  ignored and the newest upload went out.
- Also merged PR #44: main had two Alembic heads.

## Decisions

- Tailored beats starred: a tailored resume is made for exactly this job,
  and Auto Apply already picks it first.
- The switch is per tab in `chrome.storage.session`, not saved to the
  server: picking a resume for one application shouldn't change the star.
- Page-to-posting match is by address prefix (with/without `/en-US/`), so a
  Workday apply step finds its posting's description.
- `atsScore` left the popup-only list: the panel shows it in a closed shadow
  root, and the page address is read from Chrome.

## Left

- Next PR (same thread): fill name, contact, experience and education from
  the chosen resume instead of the profile; profile only for what the
  resume lacks (work authorization, EEO).
- Score without a matched posting on a form page has no keywords; could
  reuse a description seen earlier in the tab.
- Not tried on the real eBay page yet (cloud sandbox can't reach Workday).

## Pick up

`cd extension && npm test` and `CHROME_PATH=... npm run test:browser`;
`cd backend && uv run pytest tests/test_autofill_resumes.py`.
