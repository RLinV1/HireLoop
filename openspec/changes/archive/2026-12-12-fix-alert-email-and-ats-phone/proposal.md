## Why

Three backend bugs found in a review on 2026-12-12:

- The job-alert digest email put a posting's title, company, logo address and tags into its HTML unescaped. These come from company job boards, so a posting's markup (a link, an `onerror` on the logo) reached the user's inbox from HireLoop's own sender.
- The ATS score's phone check ran on the raw upload, so digits inside an email address or a link (jordan.rivera.1797067080756@example.com) read as a phone. Such a resume got the phone points and never the "add a phone" advice. `resume_contact.py` had the same bug fixed earlier that day.
- PATCH profile with `"job_alerts_enabled": null` passed validation, hit the NOT NULL column and came back as a 500 instead of a 422.

## What Changes

- `services/job_alerts.py` escapes every posting value with `html.escape`, and uses a logo only when its address is `https://`.
- `services/ats_score.py` adds `(?<!\d)` to its phone pattern and strips emails and links before looking for a phone.
- `ApplicantProfileUpdate` refuses an explicit null for `job_alerts_enabled`.

## Impact

- `backend/app/services/job_alerts.py`, `backend/app/services/ats_score.py`, `backend/app/schemas/profile.py`, their tests, `backend/CLAUDE.md`, `docs/ats_score.md`.
