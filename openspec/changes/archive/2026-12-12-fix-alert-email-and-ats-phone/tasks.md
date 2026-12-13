## 1. Job-alert email

- [x] 1.1 Escape title, company, letter tile and tags; keep only `https://` logos
- [x] 1.2 Tests: markup in a posting reaches the email as text; a non-https logo falls back to the letter tile

## 2. ATS phone check

- [x] 2.1 Add `(?<!\d)` and strip emails and links before the phone search
- [x] 2.2 Tests: digits in an email or a link are no phone; a written phone still counts

## 3. Profile update

- [x] 3.1 Refuse `job_alerts_enabled: null` with a 422
- [x] 3.2 Test: true and false pass, left out is no change, null is refused

## 4. Docs

- [x] 4.1 `backend/CLAUDE.md` escaping rule; `docs/ats_score.md` phone note
